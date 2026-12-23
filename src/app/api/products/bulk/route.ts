import { NextResponse } from 'next/server';
import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { getSettings } from '@/lib/settings';
import { pauseProductListings } from '@/lib/protection';
import { money, suggestSellPrice } from '@/lib/pricing';
import { Product } from '@/types';

type Action = 'price-set' | 'price-multiply' | 'price-add' | 'price-suggest' | 'in-prod' | 'published' | 'pause';
const ACTIONS: Action[] = ['price-set', 'price-multiply', 'price-add', 'price-suggest', 'in-prod', 'published', 'pause'];
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Body: { ids: number[], action, value? } — applies one change to many products. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const ids: number[] = Array.isArray(body?.ids) ? body.ids.map(Number).filter(Number.isFinite) : [];
  const action = body?.action as Action;
  if (ids.length === 0) return NextResponse.json({ error: 'No products selected' }, { status: 400 });
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'Unknown action' }, { status: 400 });

  if (action === 'pause') {
    let paused = 0;
    const manual = new Set<string>();
    for (const id of ids) {
      for (const r of await pauseProductListings(id, 'bulk pause')) {
        if (r.ok) paused++; else manual.add(r.platform);
      }
    }
    const products = readData().products.filter((p) => ids.includes(p.id));
    return NextResponse.json({
      products,
      message: `Paused ${paused} listing(s).${manual.size ? ` Pause by hand on: ${[...manual].join(', ')}.` : ''}`,
    });
  }

  const value = body?.value;
  const num = Number(value);
  if (['price-set', 'price-multiply', 'price-add'].includes(action) && !Number.isFinite(num)) {
    return NextResponse.json({ error: 'Enter a number' }, { status: 400 });
  }
  if (action === 'price-set' && num <= 0) return NextResponse.json({ error: 'Price must be above 0' }, { status: 400 });
  if (action === 'price-multiply' && num <= 0) return NextResponse.json({ error: 'Multiplier must be above 0' }, { status: 400 });
  if ((action === 'in-prod' || action === 'published') && typeof value !== 'boolean') {
    return NextResponse.json({ error: 'value must be true or false' }, { status: 400 });
  }
  const settings = action === 'price-suggest' ? getSettings() : null;

  const changes: { id: number; message: string }[] = [];
  const products = updateData((data) => {
    const touched: Product[] = [];
    for (const p of data.products) {
      if (!ids.includes(p.id)) continue;
      const before = p.priceSell;
      switch (action) {
        case 'price-set': p.priceSell = round2(num); break;
        case 'price-multiply': p.priceSell = round2(p.priceSell * num); break;
        case 'price-add': p.priceSell = Math.max(0.01, round2(p.priceSell + num)); break;
        case 'price-suggest': if (p.priceBuy > 0) p.priceSell = suggestSellPrice(p.priceBuy, settings!); break;
        case 'in-prod': p.isInProd = value; break;
        case 'published': p.isPublished = value; break;
      }
      if (action.startsWith('price-')) {
        if (p.priceSell !== before) changes.push({ id: p.id, message: `Price of "${p.title}" ${money(before)} → ${money(p.priceSell)} (bulk)` });
      } else {
        changes.push({ id: p.id, message: `${action === 'in-prod' ? 'In production' : 'Published'} set to ${value ? 'yes' : 'no'} for "${p.title}" (bulk)` });
      }
      touched.push(p);
    }
    return touched;
  });
  for (const c of changes) logActivity('product', c.message, c.id);
  return NextResponse.json({ products, message: `Updated ${changes.length} of ${ids.length} product(s).` });
}
