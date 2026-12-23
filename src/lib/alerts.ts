import { getDb } from '@/lib/db';
import { AppAlert } from '@/types';

const MAX_ROWS = 2000;

type Row = Omit<AppAlert, 'seen'> & { seen: number };

export function createAlert(alert: { kind: AppAlert['kind']; title: string; message: string; link?: string | null; productId?: number | null }): void {
  const db = getDb();
  db.prepare('INSERT INTO alerts (at, kind, title, message, link, product_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), alert.kind, alert.title, alert.message, alert.link ?? null, alert.productId ?? null);
  db.prepare('DELETE FROM alerts WHERE id <= (SELECT MAX(id) FROM alerts) - ?').run(MAX_ROWS);
}

const SELECT = 'SELECT id, at, kind, title, message, link, product_id AS productId, seen FROM alerts';
const toAlert = (r: Row): AppAlert => ({ ...r, seen: r.seen === 1 });

export function listAlerts(opts: { unseenOnly?: boolean; limit?: number } = {}): AppAlert[] {
  const rows = getDb()
    .prepare(`${SELECT} ${opts.unseenOnly ? 'WHERE seen = 0' : ''} ORDER BY id DESC LIMIT ?`)
    .all(Math.min(opts.limit ?? 200, 1000)) as unknown as Row[];
  return rows.map(toAlert);
}

export function unseenAlertCount(): number {
  return (getDb().prepare('SELECT COUNT(*) AS n FROM alerts WHERE seen = 0').get() as { n: number }).n;
}

export function markAlertsSeen(ids: number[] | 'all'): void {
  const db = getDb();
  if (ids === 'all') { db.exec('UPDATE alerts SET seen = 1 WHERE seen = 0'); return; }
  const stmt = db.prepare('UPDATE alerts SET seen = 1 WHERE id = ?');
  for (const id of ids) stmt.run(id);
}

/** Alerts not yet shown as desktop notifications; marks them as notified. */
export function takeUnnotifiedAlerts(): AppAlert[] {
  const db = getDb();
  const rows = db.prepare(`${SELECT} WHERE notified = 0 ORDER BY id`).all() as unknown as Row[];
  if (rows.length) db.prepare('UPDATE alerts SET notified = 1 WHERE id <= ?').run(rows[rows.length - 1].id);
  return rows.map(toAlert);
}
