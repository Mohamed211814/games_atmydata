import { getDb } from '@/lib/db';
import { ActivityEntry } from '@/types';

const MAX_ROWS = 5000;

/** Records one line in the activity log. Never throws: logging must not break the action. */
export function logActivity(type: string, message: string, productId: number | null = null): void {
  try {
    const db = getDb();
    db.prepare('INSERT INTO activity (at, type, message, product_id) VALUES (?, ?, ?, ?)')
      .run(new Date().toISOString(), type, message, productId);
    db.prepare('DELETE FROM activity WHERE id <= (SELECT MAX(id) FROM activity) - ?').run(MAX_ROWS);
  } catch (error) {
    console.error('[activity] failed to log:', error);
  }
}

export function listActivity(opts: { limit?: number; type?: string; productId?: number } = {}): ActivityEntry[] {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.type) { where.push('type = ?'); args.push(opts.type); }
  if (opts.productId) { where.push('product_id = ?'); args.push(opts.productId); }
  const sql = `SELECT id, at, type, message, product_id AS productId FROM activity
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`;
  args.push(Math.min(opts.limit ?? 300, 2000));
  return (getDb().prepare(sql).all(...args) as unknown as ActivityEntry[]).map((r) => ({ ...r }));
}

export function activityTypes(): string[] {
  return (getDb().prepare('SELECT DISTINCT type FROM activity ORDER BY type').all() as { type: string }[]).map((r) => r.type);
}
