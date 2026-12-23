'use client';

import React, { useEffect, useState } from 'react';
import type { AppSettings } from '@/types';
import { SELLING_PLATFORM_NAMES, money, suggestSellPrice } from '@/lib/pricing';

type JobStatus = { name: string; label: string; lastRun: string; ok: boolean; summary: string; running: boolean; intervalMinutes: number };

const inputCls = 'mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none';
const labelCls = 'block text-xs font-semibold text-slate-500 uppercase tracking-wider';

const JOB_LABELS: Record<string, string> = {
  stockSync: 'Supplier stock sync',
  buyLinkCheck: 'Supplier link check (+ sold-out protection)',
  savedSearches: 'Saved-search deal alerts',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [jobs, setJobs] = useState<JobStatus[]>([]);
  const [saving, setSaving] = useState(false);
  const [exampleCost, setExampleCost] = useState('10');
  const [runningJob, setRunningJob] = useState<string | null>(null);

  const loadJobs = () => fetch('/api/jobs').then((r) => (r.ok ? r.json() : [])).then(setJobs).catch(() => setJobs([]));

  const runJobNow = async (name: string) => {
    setRunningJob(name);
    try {
      const res = await fetch('/api/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      const data = await res.json();
      (window as any).showToast?.(data.summary || data.error || 'Done', res.ok ? 'success' : 'error');
      window.dispatchEvent(new Event('alerts-changed'));
    } finally {
      setRunningJob(null);
      loadJobs();
    }
  };

  useEffect(() => {
    fetch('/api/settings').then((r) => r.json()).then(setSettings);
    loadJobs();
  }, []);

  if (!settings) return <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />;

  const set = (patch: Partial<AppSettings>) => setSettings({ ...settings, ...patch });
  const setFee = (name: string, value: string) => set({ platformFees: { ...settings.platformFees, [name]: Number(value) } });

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setSettings(data);
      (window as any).showToast?.('Settings saved', 'success');
    } catch (err) {
      (window as any).showToast?.(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const cost = Number(exampleCost) || 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Settings</h1>
        <p className="mt-2 text-sm text-slate-500">Fees, pricing and background jobs. Profit figures and suggested prices use these values.</p>
      </div>

      {/* Fees */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-800">Platform fees</h2>
          <p className="text-xs text-slate-500 mt-1">The share each marketplace keeps from a sale, in percent. Check each site&apos;s seller fee page; they differ per game and category.</p>
        </div>
        {!settings.feesConfigured && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Not set yet: profit is currently calculated as if every platform charged 0%.</p>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {SELLING_PLATFORM_NAMES.map((name) => (
            <div key={name}>
              <label className={labelCls}>{name} fee %</label>
              <input type="number" min="0" max="90" step="0.1" value={settings.platformFees[name] ?? 0}
                onChange={(e) => setFee(name, e.target.value)} className={inputCls} />
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-800">Pricing rule</h2>
          <p className="text-xs text-slate-500 mt-1">Used for the sell price of products created from the extractor, and for price suggestions.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            ['multiplier', 'Multiply the buy price', 'Simple: sell = buy × N (the old fixed 3×).'],
            ['margin', 'Target profit after fees', 'Sell at the price that leaves your margin after the platform fee.'],
          ] as const).map(([mode, title, text]) => (
            <label key={mode} className={`rounded-lg border p-3 cursor-pointer ${settings.pricing.mode === mode ? 'border-emerald-500 bg-emerald-50/40' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <input type="radio" checked={settings.pricing.mode === mode} onChange={() => set({ pricing: { ...settings.pricing, mode } })} />
                {title}
              </div>
              <p className="text-xs text-slate-500 mt-1 ml-5">{text}</p>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {settings.pricing.mode === 'multiplier' ? (
            <div>
              <label className={labelCls}>Multiplier (×)</label>
              <input type="number" min="1" max="20" step="0.1" value={settings.pricing.multiplier}
                onChange={(e) => set({ pricing: { ...settings.pricing, multiplier: Number(e.target.value) } })} className={inputCls} />
            </div>
          ) : (
            <div>
              <label className={labelCls}>Profit on buy price (%)</label>
              <input type="number" min="0" max="1000" step="1" value={settings.pricing.marginPercent}
                onChange={(e) => set({ pricing: { ...settings.pricing, marginPercent: Number(e.target.value) } })} className={inputCls} />
            </div>
          )}
          <div>
            <label className={labelCls}>Rounding</label>
            <select value={settings.pricing.rounding} onChange={(e) => set({ pricing: { ...settings.pricing, rounding: e.target.value as AppSettings['pricing']['rounding'] } })} className={inputCls}>
              <option value="none">Cents (e.g. 13.47)</option>
              <option value="99">.99 endings (e.g. 13.99)</option>
              <option value="whole">Whole dollars (e.g. 14)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Example buy price ($)</label>
            <input type="number" min="0" step="0.01" value={exampleCost} onChange={(e) => setExampleCost(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SELLING_PLATFORM_NAMES.map((name) => {
            const price = suggestSellPrice(cost, settings, name);
            const profit = price - (price * (settings.platformFees[name] ?? 0)) / 100 - cost;
            return (
              <div key={name} className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                <div className="text-[10px] uppercase font-semibold text-slate-500">{name}</div>
                <div className="text-sm font-bold text-slate-900">{money(price)}</div>
                <div className="text-[11px] text-slate-500">keeps {money(profit)}</div>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400">Products get one sell price; in margin mode it uses the highest platform fee so the margin holds everywhere.</p>
      </section>

      {/* Protection + stale */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-800">Protection</h2>
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={settings.autoPauseOnSupplierLoss}
            onChange={(e) => set({ autoPauseOnSupplierLoss: e.target.checked })} />
          <span>
            <span className="block text-sm font-semibold text-slate-800">Auto-pause my listings when the supplier listing disappears</span>
            <span className="block text-xs text-slate-500">Sets G2G quantity to 0 and U7Pay offers to inactive. The other platforms have no API connection here, so you get an alert to pause them by hand. Off: you only get the alert.</span>
          </span>
        </label>
        <div className="max-w-xs">
          <label className={labelCls}>Flag unsold stock after (days)</label>
          <input type="number" min="1" max="365" value={settings.staleDays} onChange={(e) => set({ staleDays: Number(e.target.value) })} className={inputCls} />
        </div>
      </section>

      {/* Jobs */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-800">Background jobs</h2>
          <p className="text-xs text-slate-500 mt-1">Run by the app server while it is running (web or desktop), whether or not a page is open. 0 turns a job off.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {([
            ['stockSyncMinutes', 'Stock sync every (min)'],
            ['buyLinkCheckMinutes', 'Link check every (min)'],
            ['savedSearchMinutes', 'Deal alerts every (min)'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className={labelCls}>{label}</label>
              <input type="number" min="0" max="1440" value={settings.jobs[key]}
                onChange={(e) => set({ jobs: { ...settings.jobs, [key]: Number(e.target.value) } })} className={inputCls} />
            </div>
          ))}
        </div>
        {jobs.length > 0 && (
          <ul className="text-xs divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {jobs.map((j) => (
              <li key={j.name} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-700">{JOB_LABELS[j.name] || j.label || j.name}</span>
                  <span className={`block ${j.ok ? 'text-slate-500' : 'text-red-600'}`}>
                    {j.lastRun ? `${j.ok ? '✓' : '⚠ failed'} ${new Date(j.lastRun).toLocaleString()} — ${j.summary}` : 'Not run yet'}
                    {j.intervalMinutes === 0 && ' · off'}
                  </span>
                </div>
                <button onClick={() => runJobNow(j.name)} disabled={runningJob !== null || j.running}
                  className="px-3 py-1 rounded-lg font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 disabled:opacity-50 cursor-pointer shrink-0">
                  {runningJob === j.name || j.running ? 'Running…' : 'Run now'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-end">
        <button onClick={save} disabled={saving} className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer">
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </div>
  );
}
