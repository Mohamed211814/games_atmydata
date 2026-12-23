// Supplier scorecard: how each seller you buy from has worked out, from your
// products (what you bought) and sales (what you sold and any account problems).

import { Product, Sale } from '@/types';

/** Marketplace a buy link points to, for products saved before supplierSource existed. */
export function supplierSourceOf(p: { supplierSource?: string; buyLink?: string }): string {
  if (p.supplierSource) return p.supplierSource;
  const link = (p.buyLink || '').toLowerCase();
  if (link.includes('funpay')) return 'FunPay';
  if (link.includes('eldorado')) return 'Eldorado';
  return link ? 'Other' : 'Unknown';
}

export const supplierKey = (source: string, seller?: string) => `${source.toLowerCase()}|${(seller || '').trim().toLowerCase()}`;

export type SupplierRow = {
  key: string;
  source: string;
  seller: string; // '' when not recorded
  bought: number; // products bought from this supplier (still in the system)
  spend: number; // sum of their buy prices
  sold: number;
  revenue: number;
  profit: number;
  problems: number; // bad accounts: flagged products + sales with a problem
  brokenLinks: number; // supplier listings that disappeared
  problemRate: number; // problems / (bought or sold, whichever is larger)
  lastBoughtAt?: string;
};

export function buildScorecard(products: Product[], sales: Sale[]): SupplierRow[] {
  const rows = new Map<string, SupplierRow>();
  const row = (source: string, seller?: string) => {
    const key = supplierKey(source, seller);
    let r = rows.get(key);
    if (!r) {
      r = { key, source, seller: (seller || '').trim(), bought: 0, spend: 0, sold: 0, revenue: 0, profit: 0, problems: 0, brokenLinks: 0, problemRate: 0 };
      rows.set(key, r);
    }
    return r;
  };

  const productById = new Map(products.map((p) => [p.id, p]));
  for (const p of products) {
    const r = row(supplierSourceOf(p), p.supplierSeller);
    r.bought += 1;
    r.spend += Number(p.priceBuy) || 0;
    if (p.supplierProblem) r.problems += 1;
    if (p.isBuyLinkBroken) r.brokenLinks += 1;
    const added = p.createdAt || (p.id > 1e12 ? new Date(p.id).toISOString() : undefined);
    if (added && (!r.lastBoughtAt || added > r.lastBoughtAt)) r.lastBoughtAt = added;
  }
  for (const s of sales) {
    const product = s.productId ? productById.get(s.productId) : undefined;
    const source = s.supplierSource || (product ? supplierSourceOf(product) : 'Unknown');
    const r = row(source, s.supplierSeller ?? product?.supplierSeller);
    r.sold += 1;
    r.revenue += s.salePrice;
    r.profit += s.profit;
    // A problem already flagged on the product is not counted twice.
    if (s.accountProblem && !product?.supplierProblem) r.problems += 1;
  }
  for (const r of rows.values()) {
    const base = Math.max(r.bought, r.sold);
    r.problemRate = base > 0 ? r.problems / base : 0;
    r.spend = Math.round(r.spend * 100) / 100;
    r.revenue = Math.round(r.revenue * 100) / 100;
    r.profit = Math.round(r.profit * 100) / 100;
  }
  return [...rows.values()].sort((a, b) => b.bought + b.sold - (a.bought + a.sold));
}
