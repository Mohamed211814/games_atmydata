import { getDb, transaction, readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { getSettings, feeFor } from '@/lib/settings';
import { profitFor } from '@/lib/pricing';
import { Sale } from '@/types';

export function listSales(opts: { from?: string; to?: string } = {}): Sale[] {
  const where: string[] = [];
  const args: string[] = [];
  if (opts.from) { where.push('sold_at >= ?'); args.push(opts.from); }
  if (opts.to) { where.push('sold_at <= ?'); args.push(opts.to); }
  const rows = getDb()
    .prepare(`SELECT data FROM sales ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY sold_at DESC, id DESC`)
    .all(...args) as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as Sale);
}

export type NewSale = {
  productId: number;
  platform: string;
  salePrice: number;
  feePercent?: number;
  buyCost?: number;
  soldAt?: string;
  note?: string;
  reduceStock?: boolean;
};

/**
 * Records a sale of one account. Fee defaults to the platform's fee in settings,
 * cost to the product's buy price. Stock (and the platform row's count) drops by one.
 */
export function addSale(input: NewSale): Sale {
  const settings = getSettings();
  const product = readData().products.find((p) => p.id === input.productId);
  if (!product) throw new Error('Product not found');

  const feePercent = input.feePercent ?? feeFor(settings, input.platform);
  const buyCost = input.buyCost ?? product.priceBuy ?? 0;
  const { feeAmount, profit } = profitFor(input.salePrice, buyCost, feePercent);
  const soldAt = input.soldAt ? new Date(input.soldAt).toISOString() : new Date().toISOString();

  const sale: Sale = {
    id: Date.now(),
    productId: product.id,
    productTitle: product.title,
    categoryId: product.categoryId,
    platform: input.platform,
    salePrice: input.salePrice,
    feePercent,
    feeAmount,
    buyCost,
    profit,
    soldAt,
    supplierSource: product.supplierSource,
    supplierSeller: product.supplierSeller,
    note: input.note?.trim() || undefined,
  };

  transaction((db) => {
    db.prepare('INSERT INTO sales (id, product_id, sold_at, data) VALUES (?, ?, ?, ?)')
      .run(sale.id, sale.productId, sale.soldAt, JSON.stringify(sale));
  });

  if (input.reduceStock !== false) {
    updateData((data) => {
      const p = data.products.find((x) => x.id === product.id);
      if (!p) return;
      p.count = Math.max(0, (p.count ?? 0) - 1);
      p.platformSellList = (p.platformSellList || []).map((row) => {
        if (row.platform.toLowerCase() !== input.platform.toLowerCase()) return row;
        const left = Math.max(0, (row.countSell ?? 0) - 1);
        return { ...row, countSell: left, isSell: left > 0 ? row.isSell : false };
      });
    });
  }

  logActivity('sale', `Sold "${product.title}" on ${input.platform} for $${input.salePrice} (profit $${profit})`, product.id);
  return sale;
}

export function updateSale(id: number, patch: { accountProblem?: boolean; note?: string }): Sale | null {
  return transaction((db) => {
    const row = db.prepare('SELECT data FROM sales WHERE id = ?').get(id) as { data: string } | undefined;
    if (!row) return null;
    const sale = JSON.parse(row.data) as Sale;
    if (typeof patch.accountProblem === 'boolean') sale.accountProblem = patch.accountProblem;
    if (typeof patch.note === 'string') sale.note = patch.note.trim() || undefined;
    db.prepare('UPDATE sales SET data = ? WHERE id = ?').run(JSON.stringify(sale), id);
    return sale;
  });
}

/** Removes a sale record; with restoreStock the product gets its account back. */
export function removeSale(id: number, restoreStock: boolean): boolean {
  const row = getDb().prepare('SELECT data FROM sales WHERE id = ?').get(id) as { data: string } | undefined;
  if (!row) return false;
  const sale = JSON.parse(row.data) as Sale;
  getDb().prepare('DELETE FROM sales WHERE id = ?').run(id);
  if (restoreStock && sale.productId) {
    updateData((data) => {
      const p = data.products.find((x) => x.id === sale.productId);
      if (p) p.count = (p.count ?? 0) + 1;
    });
  }
  logActivity('sale', `Removed sale of "${sale.productTitle}" on ${sale.platform}${restoreStock ? ' (stock restored)' : ''}`, sale.productId);
  return true;
}
