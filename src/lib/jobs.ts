// In-process background scheduler. Started once per server from instrumentation.ts;
// each job runs at the interval set in Settings and records its last result.

import { getDb } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { createAlert } from '@/lib/alerts';
import { runStockSync } from '@/lib/stockSync';
import { runBuyLinkCheck } from '@/lib/buyLinkCheck';
import { handleSupplierLoss } from '@/lib/protection';
import { runAllSavedSearches } from '@/lib/savedSearches';
import { AppSettings } from '@/types';

export type JobName = 'stockSync' | 'buyLinkCheck' | 'savedSearches';

type JobDef = { label: string; intervalKey: keyof AppSettings['jobs']; run: () => Promise<string> };

const JOBS: Record<JobName, JobDef> = {
  stockSync: {
    label: 'Supplier stock sync',
    intervalKey: 'stockSyncMinutes',
    run: async () => {
      const r: any = await runStockSync();
      return `${r.totalChecked ?? 0} checked, ${r.totalUpdated ?? 0} updated`;
    },
  },
  buyLinkCheck: {
    label: 'Supplier link check',
    intervalKey: 'buyLinkCheckMinutes',
    run: async () => {
      const r = await runBuyLinkCheck('all');
      await handleSupplierLoss(r.newlyBrokenIds, r.failedLinks);
      return `${r.totalChecked} checked, ${r.failedLinks.length} broken (${r.newlyBrokenIds.length} new)`;
    },
  },
  savedSearches: {
    label: 'Saved searches',
    intervalKey: 'savedSearchMinutes',
    run: runAllSavedSearches,
  },
};

export const JOB_NAMES = Object.keys(JOBS) as JobName[];

export function isJobName(name: unknown): name is JobName {
  return typeof name === 'string' && name in JOBS;
}

type State = { started: boolean; running: Set<JobName>; timer?: ReturnType<typeof setInterval> };
const g = globalThis as unknown as { __jobs?: State };
const state: State = (g.__jobs ??= { started: false, running: new Set() });

type RunRow = { name: string; last_run: string; ok: number; summary: string };

function lastRun(name: JobName): RunRow | undefined {
  return getDb().prepare('SELECT name, last_run, ok, summary FROM job_runs WHERE name = ?').get(name) as RunRow | undefined;
}

function record(name: JobName, ok: boolean, summary: string) {
  getDb().prepare('INSERT INTO job_runs (name, last_run, ok, summary) VALUES (?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET last_run = excluded.last_run, ok = excluded.ok, summary = excluded.summary')
    .run(name, new Date().toISOString(), ok ? 1 : 0, summary.slice(0, 1000));
}

/** Runs one job now unless it is already running. */
export async function runJob(name: JobName): Promise<{ ok: boolean; summary: string; skipped?: boolean }> {
  if (state.running.has(name)) return { ok: true, summary: 'Already running', skipped: true };
  state.running.add(name);
  const wasOk = lastRun(name)?.ok !== 0;
  try {
    const summary = await JOBS[name].run();
    record(name, true, summary);
    return { ok: true, summary };
  } catch (err: any) {
    const summary = String(err?.message || err);
    record(name, false, summary);
    // Alert when a job starts failing, not on every failed run.
    if (wasOk) createAlert({ kind: 'job_error', title: `${JOBS[name].label} failed`, message: summary.slice(0, 500) });
    console.error(`[jobs] ${name} failed:`, summary);
    return { ok: false, summary };
  } finally {
    state.running.delete(name);
  }
}

export function jobStatus() {
  const settings = getSettings();
  return JOB_NAMES.map((name) => {
    const row = lastRun(name);
    const minutes = settings.jobs[JOBS[name].intervalKey];
    return {
      name,
      label: JOBS[name].label,
      intervalMinutes: minutes,
      lastRun: row?.last_run ?? '',
      ok: row ? row.ok === 1 : true,
      summary: row?.summary ?? 'Not run yet',
      running: state.running.has(name),
      nextRun: minutes > 0 ? new Date((row ? Date.parse(row.last_run) : Date.now()) + minutes * 60000).toISOString() : '',
    };
  });
}

function tick() {
  let settings: AppSettings;
  try {
    settings = getSettings();
  } catch (err) {
    console.error('[jobs] could not read settings:', err);
    return;
  }
  for (const name of JOB_NAMES) {
    const minutes = settings.jobs[JOBS[name].intervalKey];
    if (!minutes || minutes <= 0 || state.running.has(name)) continue;
    const row = lastRun(name);
    if (row && Date.now() - Date.parse(row.last_run) < minutes * 60000) continue;
    void runJob(name);
  }
}

export function startScheduler() {
  if (state.started || process.env.DISABLE_JOBS === '1') return;
  state.started = true;
  // Give the server a moment to finish starting before the first checks.
  setTimeout(tick, 30_000);
  state.timer = setInterval(tick, 60_000);
  state.timer.unref?.();
  console.log('[jobs] background scheduler started');
}
