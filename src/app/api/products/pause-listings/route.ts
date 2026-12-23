import { NextResponse } from 'next/server';
import { readData } from '@/lib/db';
import { pauseProductListings } from '@/lib/protection';

/** Body: { ids: number[], reason? } — pauses every live listing of these products. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const ids: number[] = Array.isArray(body?.ids) ? body.ids.map(Number).filter(Number.isFinite) : [];
  if (ids.length === 0) return NextResponse.json({ error: 'ids is required' }, { status: 400 });
  const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 100) : 'paused by hand';
  const results = [];
  for (const id of ids) {
    results.push({ id, results: await pauseProductListings(id, reason) });
  }
  return NextResponse.json({ results, products: readData().products.filter((p) => ids.includes(p.id)) });
}
