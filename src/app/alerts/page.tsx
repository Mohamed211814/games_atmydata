'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { AppAlert, SavedSearch } from '@/types';

const KIND: Record<AppAlert['kind'], { label: string; cls: string; icon: string }> = {
  deal: { label: 'Deal', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: '💰' },
  supplier_lost: { label: 'Supplier gone', cls: 'bg-red-50 text-red-800 border-red-200', icon: '⛔' },
  job_error: { label: 'Job failed', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: '⚠️' },
  info: { label: 'Info', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'ℹ️' },
};

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString() : 'never');

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AppAlert[] | null>(null);
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [filter, setFilter] = useState<'all' | 'unseen' | AppAlert['kind']>('all');
  const [runningId, setRunningId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [a, s] = await Promise.all([
      fetch('/api/alerts?limit=300').then((r) => r.json()),
      fetch('/api/saved-searches').then((r) => r.json()),
    ]);
    setAlerts(a.alerts || []);
    setSearches(Array.isArray(s) ? s : []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const markSeen = async (body: { ids?: number[]; all?: boolean }) => {
    await fetch('/api/alerts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    window.dispatchEvent(new Event('alerts-changed'));
    load();
  };

  const patchSearch = async (id: number, patch: Partial<SavedSearch>) => {
    const res = await fetch('/api/saved-searches', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...patch }) });
    const data = await res.json();
    if (!res.ok) (window as any).showToast?.(data.error || 'Update failed', 'error');
    load();
  };

  const deleteSearch = async (s: SavedSearch) => {
    if (!window.confirm(`Delete the saved search "${s.name}"?`)) return;
    await fetch('/api/saved-searches', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.id }) });
    load();
  };

  const runSearch = async (s: SavedSearch) => {
    setRunningId(s.id);
    try {
      const res = await fetch('/api/saved-searches/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Run failed');
      (window as any).showToast?.(data.summary, 'success');
      window.dispatchEvent(new Event('alerts-changed'));
    } catch (err: any) {
      (window as any).showToast?.(err.message, 'error');
    } finally {
      setRunningId(null);
      load();
    }
  };

  const shown = (alerts || []).filter((a) => filter === 'all' || (filter === 'unseen' ? !a.seen : a.kind === filter));
  const unseen = (alerts || []).filter((a) => !a.seen).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Alerts</h1>
          <p className="mt-2 text-sm text-slate-500">New deals from saved searches, lost suppliers and failed background jobs.</p>
        </div>
        {unseen > 0 && (
          <button onClick={() => markSeen({ all: true })}
            className="px-4 py-2 rounded-lg text-sm font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer">
            Mark all {unseen} as seen
          </button>
        )}
      </div>

      {/* Saved searches */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">Saved searches</h2>
          <Link href="/funpay-extractor" className="text-xs font-bold text-emerald-700 hover:underline">+ New from the supply extractor</Link>
        </div>
        {searches.length === 0 ? (
          <p className="text-sm text-slate-500">
            None yet. In the supply extractor, set your filters (optionally turn on “Compare with Eldorado prices”) and press
            <span className="font-semibold"> 🔔 Alert me on new matches</span>. The search then re-runs in the background at the interval set in Settings.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {searches.map((s) => (
              <li key={s.id} className="py-3 flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-800">{s.name}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">{s.source}</span>
                    {s.compareEldoradoGameUrl && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        deals ≥ {s.minMarginPercent ?? 30}% vs Eldorado
                      </span>
                    )}
                    {!s.enabled && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">paused</span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {[s.keyword && `“${s.keyword}”`, s.minPrice && `> $${s.minPrice}`, s.maxPrice && `< $${s.maxPrice}`,
                      s.minRating && `★ ≥ ${s.minRating}`, s.minSales && `${s.minSales}+ reviews`, s.instantOnly && 'instant only']
                      .filter(Boolean).join(' · ') || 'No extra filters'}
                  </p>
                  <p className={`text-xs mt-0.5 ${s.lastOk === false ? 'text-red-700' : 'text-slate-400'}`}>
                    Last run: {when(s.lastRunAt)}{s.lastSummary ? ` — ${s.lastSummary}` : ''}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => runSearch(s)} disabled={runningId !== null}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer">
                    {runningId === s.id ? 'Running…' : 'Run now'}
                  </button>
                  <button onClick={() => patchSearch(s.id, { enabled: !s.enabled })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer">
                    {s.enabled ? 'Pause' : 'Resume'}
                  </button>
                  <button onClick={() => deleteSearch(s)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Alerts */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter alerts">
          {(['all', 'unseen', 'deal', 'supplier_lost', 'job_error', 'info'] as const).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${filter === f ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}>
              {f === 'all' ? 'All' : f === 'unseen' ? `Unseen (${unseen})` : KIND[f].label}
            </button>
          ))}
        </div>

        {alerts === null ? (
          <div className="h-40 bg-slate-50 rounded-lg animate-pulse" />
        ) : shown.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No alerts here.</p>
        ) : (
          <ul className="space-y-2">
            {shown.map((a) => (
              <li key={a.id} className={`rounded-lg border p-3 flex gap-3 items-start ${a.seen ? 'border-slate-200 bg-white' : 'border-emerald-300 bg-emerald-50/30'}`}>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 mt-0.5 ${KIND[a.kind].cls}`}>
                  {KIND[a.kind].icon} {KIND[a.kind].label}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 break-words">{a.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5 break-words">{a.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {when(a.at)}
                    {a.link && <> · <a href={a.link} target="_blank" rel="noopener noreferrer" className="text-emerald-700 font-semibold hover:underline">Open listing ↗</a></>}
                    {a.productId && <> · <Link href={`/activity?productId=${a.productId}`} className="text-emerald-700 font-semibold hover:underline">Product history</Link></>}
                  </p>
                </div>
                {!a.seen && (
                  <button onClick={() => markSeen({ ids: [a.id] })}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer" aria-label={`Mark "${a.title}" as seen`}>
                    ✓ Seen
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
