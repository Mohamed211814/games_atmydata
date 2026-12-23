import fs from 'fs';
import path from 'path';
import { DataSchema } from '@/types';

const baseDir = process.env.APPDATA_DIR || process.cwd();
const dataDir = path.join(baseDir, 'data');
const filePath = path.join(dataDir, 'data.json');
const backupDir = path.join(dataDir, 'backups');
const BACKUPS_TO_KEEP = 14;

function emptyData(): DataSchema {
  return { categories: [], products: [] };
}

export function readData(): DataSchema {
  if (!fs.existsSync(filePath)) {
    const initialData = emptyData();
    writeData(initialData);
    return initialData;
  }

  const rawData = fs.readFileSync(filePath, 'utf-8');
  try {
    return JSON.parse(rawData) as DataSchema;
  } catch (error) {
    // Never fall back to empty data here: the next write would overwrite
    // every product. Fail loudly so the file can be restored from data/backups.
    console.error(`Data file ${filePath} is not valid JSON:`, error);
    throw new Error(`Data file is corrupt (${filePath}). Restore it from ${backupDir}.`);
  }
}

// Copies the current data file to data/backups/data-YYYY-MM-DD.json once per day
// and prunes old copies.
function backupOncePerDay(): void {
  if (!fs.existsSync(filePath)) return;
  try {
    fs.mkdirSync(backupDir, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    const target = path.join(backupDir, `data-${today}.json`);
    if (fs.existsSync(target)) return;

    fs.copyFileSync(filePath, target);

    const backups = fs
      .readdirSync(backupDir)
      .filter((name) => /^data-\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .sort();
    for (const old of backups.slice(0, Math.max(0, backups.length - BACKUPS_TO_KEEP))) {
      fs.unlinkSync(path.join(backupDir, old));
    }
  } catch (error) {
    console.error('Failed to back up data file:', error);
  }
}

// Windows can briefly lock a file (antivirus, indexer), so retry the rename.
function renameWithRetry(from: string, to: string): void {
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 5 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw error;
      const until = Date.now() + 50 * (attempt + 1);
      while (Date.now() < until) { /* short synchronous wait */ }
    }
  }
}

export function writeData(data: DataSchema): void {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    backupOncePerDay();
    // Write the full file elsewhere, then swap it in, so a crash mid-write
    // can never leave a half-written data.json.
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    renameWithRetry(tmpPath, filePath);
  } catch (error) {
    console.error('Error writing data file:', error);
    try { fs.rmSync(tmpPath, { force: true }); } catch { /* ignore */ }
    throw new Error('Failed to persist data updates.');
  }
}
