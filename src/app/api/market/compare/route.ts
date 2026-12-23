import { NextResponse } from 'next/server';
import { eldoradoMarketIndex } from '@/lib/savedSearches';
import { dealMargin, estimateResale } from '@/lib/market';
import { getSettings } from '@/lib/settings';

/**
 * Body: { gameUrl, gameName, keyword, items: [{ key, title, price }] }
 * Estimates what each supplier listing would resell for on Eldorado, from the
 * asking prices of similar Eldorado listings.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const items: { key: string; title: string; price: number }[] = Array.isArray(body?.items) ? body.items.slice(0, 5000) : [];
  if (typeof body?.gameUrl !== 'string') return NextResponse.json({ error: 'gameUrl is required' }, { status: 400 });
  try {
    const index = await eldoradoMarketIndex(body.gameUrl, String(body.gameName || ''), String(body.keyword || ''));
    const fees = getSettings().platformFees;
    const estimates: Record<string, unknown> = {};
    for (const it of items) {
      if (!it || typeof it.title !== 'string' || typeof it.key !== 'string') continue;
      const est = estimateResale(it.title, index);
      if (!est) continue;
      estimates[it.key] = { ...est, ...dealMargin(Number(it.price) || 0, est, fees) };
    }
    return NextResponse.json({ referenceCount: index.offers.length, estimates });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Eldorado request failed' }, { status: 502 });
  }
}
