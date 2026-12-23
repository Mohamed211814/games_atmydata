import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { DataSchema, Category, Product, PlatformConfig } from '@/types';

// All app data lives in one SQLite file: <APPDATA_DIR>/data/app.db
// (APPDATA_DIR defaults to the project folder; the desktop app sets it).
//
// Products, categories and platform configs keep the old whole-dataset API
// (readData / writeData / updateData) so existing routes work unchanged.
// Newer features (sales, activity, alerts, saved searches) use their own tables.

const baseDir = process.env.APPDATA_DIR || process.cwd();
export const dataDir = path.join(baseDir, 'data');
const dbPath = path.join(dataDir, 'app.db');
const legacyJsonPath = path.join(dataDir, 'data.json');
const backupDir = path.join(dataDir, 'backups');
const BACKUPS_TO_KEEP = 14;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, data TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS platform_configs (id INTEGER PRIMARY KEY, data TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY, product_id INTEGER, sold_at TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sales_sold_at ON sales (sold_at);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, type TEXT NOT NULL,
  message TEXT NOT NULL, product_id INTEGER);
CREATE TABLE IF NOT EXISTS saved_searches (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS seen_listings (
  search_id INTEGER NOT NULL, listing_key TEXT NOT NULL, first_seen TEXT NOT NULL,
  PRIMARY KEY (search_id, listing_key));
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL,
  title TEXT NOT NULL, message TEXT NOT NULL, link TEXT, product_id INTEGER,
  seen INTEGER NOT NULL DEFAULT 0, notified INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS job_runs (
  name TEXT PRIMARY KEY, last_run TEXT NOT NULL, ok INTEGER NOT NULL, summary TEXT NOT NULL);
`;

// Keep one connection per server process (survives dev hot reloads).
const globalForDb = globalThis as unknown as { __appDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (globalForDb.__appDb) return globalForDb.__appDb;
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = OFF;');
  db.exec(SCHEMA);
  importLegacyJson(db);
  globalForDb.__appDb = db;
  return db;
}

/** Runs fn inside one write transaction; rolls back if it throws. */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// One-time move from the old data/data.json file.
function importLegacyJson(db: DatabaseSync): void {
  if (!fs.existsSync(legacyJsonPath)) return;
  const counts = db.prepare(
    'SELECT (SELECT COUNT(*) FROM products) AS p, (SELECT COUNT(*) FROM categories) AS c'
  ).get() as { p: number; c: number };
  if (counts.p > 0 || counts.c > 0) return; // already imported

  const raw = fs.readFileSync(legacyJsonPath, 'utf-8');
  let legacy: DataSchema;
  try {
    legacy = JSON.parse(raw) as DataSchema;
  } catch {
    throw new Error(`Cannot import ${legacyJsonPath}: it is not valid JSON. Restore it from ${backupDir}.`);
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    replaceAll(db, legacy);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  const stamp = new Date().toISOString().slice(0, 10);
  fs.renameSync(legacyJsonPath, path.join(dataDir, `data.json.imported-${stamp}`));
  console.log(`[db] Imported ${legacy.products?.length ?? 0} products from data.json into app.db`);
}

function replaceAll(db: DatabaseSync, data: DataSchema): void {
  db.exec('DELETE FROM categories; DELETE FROM products; DELETE FROM platform_configs;');
  // seq keeps the list order (ids alone would sort differently)
  const insCat = db.prepare('INSERT INTO categories (id, name, seq) VALUES (?, ?, ?)');
  (data.categories || []).forEach((c, i) => insCat.run(c.id, c.name, i));
  const insProd = db.prepare('INSERT INTO products (id, data, seq) VALUES (?, ?, ?)');
  (data.products || []).forEach((p, i) => insProd.run(p.id, JSON.stringify(p), i));
  const insCfg = db.prepare('INSERT INTO platform_configs (id, data, seq) VALUES (?, ?, ?)');
  (data.platformConfigs || []).forEach((cfg, i) => insCfg.run(cfg.id, JSON.stringify(cfg), i));
}

function readAll(db: DatabaseSync): DataSchema {
  const categories = (db.prepare('SELECT id, name FROM categories ORDER BY seq').all() as unknown as Category[])
    .map((c) => ({ id: Number(c.id), name: String(c.name) }));
  const products = (db.prepare('SELECT data FROM products ORDER BY seq').all() as { data: string }[])
    .map((r) => JSON.parse(r.data) as Product);
  const platformConfigs = (db.prepare('SELECT data FROM platform_configs ORDER BY seq').all() as { data: string }[])
    .map((r) => JSON.parse(r.data) as PlatformConfig);
  return { categories, products, platformConfigs };
}

export function readData(): DataSchema {
  return readAll(getDb());
}

export function writeData(data: DataSchema): void {
  backupOncePerDay();
  transaction((db) => replaceAll(db, data));
}

/**
 * Read-modify-write in one step. Use this instead of readData() ... await ... writeData()
 * when a route does slow work in between: re-reading here means edits made in the
 * meantime are not overwritten.
 */
export function updateData<T>(fn: (data: DataSchema) => T): T {
  backupOncePerDay();
  return transaction((db) => {
    const data = readAll(db);
    const result = fn(data);
    replaceAll(db, data);
    return result;
  });
}

// Daily snapshot: data/backups/app-YYYY-MM-DD.db, keeping the newest 14.
let lastBackupDay = '';
function backupOncePerDay(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (lastBackupDay === today) return;
  try {
    fs.mkdirSync(backupDir, { recursive: true });
    const target = path.join(backupDir, `app-${today}.db`);
    if (!fs.existsSync(target)) {
      getDb().exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
    }
    lastBackupDay = today;
    const backups = fs.readdirSync(backupDir).filter((n) => /^app-\d{4}-\d{2}-\d{2}\.db$/.test(n)).sort();
    for (const old of backups.slice(0, Math.max(0, backups.length - BACKUPS_TO_KEEP))) {
      fs.unlinkSync(path.join(backupDir, old));
    }
  } catch (error) {
    console.error('[db] Daily backup failed:', error);
  }
}
