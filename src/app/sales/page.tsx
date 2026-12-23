'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { AppSettings, Category, Product, Sale } from '@/types';
import { money, productAddedAt } from '@/lib/pricing';
import RecordSaleModal from '@/components/RecordSaleModal';

type Period = '30' | '90' | '365' | 'all';
const PERIODS: { id: Period; label: string }[] = [
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
  { id: '365', label: 'Last 12 months' },
  { id: 'all', label: 'All time' },
];

const POSITIVE = '#059669'; // emerald-600, the app accent (single series)
const NEGATIVE = '#dc2626'; // red-600, losses (always labelled "loss")

type Group = { key: string; revenue: number; profit: number; count: number };

function groupBy(sales: Sale[], keyOf: (s: Sale) => string): Group[] {
  const map = new Map<string, Group>();
  for (const s of sales) {
    const key = keyOf(s);
    const g = map.get(key) || { key, revenue: 0, profit: 0, count: 0 };
    g.revenue += s.salePrice; g.profit += s.profit; g.count += 1;
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.profit - a.profit);
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-extrabold ${tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-slate-900'}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

/** Horizontal profit bars for a breakdown; numbers are always printed, bars only show scale. */
function BreakdownBars({ title, groups }: { title: string; groups: Group[] }) {
  const max = Math.max(1, ...groups.map((g) => Math.abs(g.profit)));
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <h3 className="text-sm font-bold text-slate-800 mb-3">{title}</h3>
      {groups.length === 0 ? <p className="text-xs text-slate-400">No sales in this period.</p> : (
        <ul className="space-y-2.5">
          {groups.slice(0, 10).map((g) => (
            <li key={g.key} title={`${g.key}: ${g.count} sold, revenue ${money(g.revenue)}, profit ${money(g.profit)}`}>
              <div className="flex justify-between text-xs mb-1 gap-2">
                <span className="font-semibold text-slate-700 truncate">{g.key}</span>
                <span className="text-slate-600 shrink-0">{g.count} sold · <span className="font-bold text-slate-900">{money(g.profit)}</span>{g.profit < 0 && ' (loss)'}</span>
              </div>
              <div className="h-2 rounded bg-slate-100">
                <div className="h-2 rounded" style={{ width: `${(Math.abs(g.profit) / max) * 100}%`, background: g.profit < 0 ? NEGATIVE : POSITIVE }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Monthly profit columns with a hover tooltip. */
function MonthlyChart({ sales }: { sales: Sale[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const months = useMemo(() => {
    const now = new Date();
    const list: { key: string; label: string; profit: number; revenue: number; count: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en-US', { month: 'short' }), profit: 0, revenue: 0, count: 0 });
    }
    for (const s of sales) {
      const m = list.find((x) => x.key === s.soldAt.slice(0, 7));
      if (m) { m.profit += s.profit; m.revenue += s.salePrice; m.count += 1; }
    }
    return list;
  }, [sales]);
  const max = Math.max(1, ...months.map((m) => Math.abs(m.profit)));
  const H = 160;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <h3 className="text-sm font-bold text-slate-800">Profit per month</h3>
      <p className="text-xs text-slate-500 mb-4">Last 12 months, after platform fees and buy cost</p>
      <div className="relative">
        <div className="flex items-end gap-1.5 border-b border-slate-200" style={{ height: H }}>
          {months.map((m, i) => (
            <div key={m.key} className="flex-1 h-full flex flex-col justify-end cursor-default"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="mx-auto w-full max-w-8 rounded-t"
                style={{ height: m.profit === 0 ? 0 : Math.max(3, (Math.abs(m.profit) / max) * (H - 8)), background: m.profit < 0 ? NEGATIVE : POSITIVE, opacity: hover === null || hover === i ? 1 : 0.55 }} />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 mt-1">
          {months.map((m) => <div key={m.key} className="flex-1 text-center text-[10px] text-slate-500">{m.label}</div>)}
        </div>
        {hover !== null && (
          <div className="absolute -top-2 z-10 pointer-events-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `min(calc(${((hover + 0.5) / 12) * 100}% - 70px), calc(100% - 150px))` }}>
            <div className="font-bold text-slate-800">{months[hover].label} {months[hover].key.slice(0, 4)}</div>
            <div className="text-slate-600">{months[hover].count} sold · revenue {money(months[hover].revenue)}</div>
            <div className="font-bold text-slate-900">Profit {money(months[hover].profit)}{months[hover].profit < 0 && ' (loss)'}</div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [period, setPeriod] = useState<Period>('30');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const load = async () => {
    const [s, p, c, st] = await Promise.all([
      fetch('/api/sales').then((r) => r.json()),
      fetch('/api/products').then((r) => r.json()),
      fetch('/api/categories').then((r) => r.json()),
      fetch('/api/settings').then((r) => r.json()),
    ]);
    setSales(s); setProducts(p); setCategories(c); setSettings(st);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const inPeriod = useMemo(() => {
    if (period === 'all') return sales;
    const from = Date.now() - Number(period) * 86400000;
    return sales.filter((s) => new Date(s.soldAt).getTime() >= from);
  }, [sales, period]);

  const totals = useMemo(() => {
    const t = inPeriod.reduce((a, s) => ({ revenue: a.revenue + s.salePrice, fees: a.fees + s.feeAmount, cost: a.cost + s.buyCost, profit: a.profit + s.profit }), { revenue: 0, fees: 0, cost: 0, profit: 0 });
    return { ...t, margin: t.cost > 0 ? (t.profit / t.cost) * 100 : null };
  }, [inPeriod]);

  const catName = (id: number | null) => categories.find((c) => c.id === id)?.name || 'Unknown game';
  const byGame = useMemo(() => groupBy(inPeriod, (s) => catName(s.categoryId)), [inPeriod, categories]); // eslint-disable-line react-hooks/exhaustive-deps
  const byPlatform = useMemo(() => groupBy(inPeriod, (s) => s.platform), [inPeriod]);

  const stale = useMemo(() => {
    const days = settings?.staleDays ?? 30;
    return products
      .filter((p) => (p.count ?? 0) > 0)
      .map((p) => {
        const added = productAddedAt(p);
        return { p, age: added ? Math.floor((Date.now() - added.getTime()) / 86400000) : null };
      })
      .filter((x) => x.age !== null && x.age >= days)
      .sort((a, b) => (b.age ?? 0) - (a.age ?? 0));
  }, [products, settings]);
  const staleCapital = stale.reduce((a, x) => a + (x.p.priceBuy || 0) * (x.p.count || 0), 0);

  const toggleProblem = async (s: Sale) => {
    const res = await fetch('/api/sales', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.id, accountProblem: !s.accountProblem }) });
    if (res.ok) { const updated = await res.json(); setSales((prev) => prev.map((x) => (x.id === s.id ? updated : x))); }
  };
  const removeSaleRow = async (s: Sale) => {
    if (!window.confirm(`Delete the sale of "${s.productTitle}"?`)) return;
    const restoreStock = window.confirm('Put the account back into stock (+1)?');
    const res = await fetch('/api/sales', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.id, restoreStock }) });
    if (res.ok) load();
  };

  if (loading) return <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Sales & Profit</h1>
          <p className="mt-2 text-sm text-slate-500">What sold, what you earned after fees, and stock that is not moving.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="self-start inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer">
          💰 Record a sale
        </button>
      </div>

      {settings && !settings.feesConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Platform fees are not set, so profit is shown <strong>before</strong> fees. <Link href="/settings" className="underline font-semibold">Set your fees in Settings</Link>.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button key={p.id} onClick={() => setPeriod(p.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${period === p.id ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Tile label="Profit" value={money(totals.profit)} sub={`${inPeriod.length} sold`} tone={totals.profit < 0 ? 'bad' : 'good'} />
        <Tile label="Revenue" value={money(totals.revenue)} />
        <Tile label="Platform fees" value={money(totals.fees)} />
        <Tile label="Accounts cost" value={money(totals.cost)} />
        <Tile label="Margin on cost" value={totals.margin === null ? '—' : `${totals.margin.toFixed(0)}%`} />
      </div>

      <MonthlyChart sales={sales} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BreakdownBars title="Profit by game" groups={byGame} />
        <BreakdownBars title="Profit by platform" groups={byPlatform} />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-800">Unsold for {settings?.staleDays ?? 30}+ days</h3>
          <span className="text-xs text-slate-500">{stale.length} products · {money(staleCapital)} of your money tied up</span>
        </div>
        {stale.length === 0 ? <p className="text-xs text-slate-400">Nothing old in stock. 👍</p> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-3 font-semibold">Product</th><th className="py-2 pr-3 font-semibold">Game</th>
                <th className="py-2 pr-3 font-semibold text-right">Days</th><th className="py-2 pr-3 font-semibold text-right">Stock</th>
                <th className="py-2 pr-3 font-semibold text-right">Cost</th><th className="py-2 font-semibold text-right">Price</th>
              </tr></thead>
              <tbody>
                {stale.slice(0, 30).map(({ p, age }) => (
                  <tr key={p.id} className="border-b border-slate-50">
                    <td className="py-2 pr-3"><Link href={`/?openProduct=${p.id}`} className="text-slate-800 hover:text-emerald-700 font-medium line-clamp-1">{p.title}</Link></td>
                    <td className="py-2 pr-3 text-slate-600">{catName(p.categoryId)}</td>
                    <td className="py-2 pr-3 text-right font-bold text-amber-700">{age}</td>
                    <td className="py-2 pr-3 text-right">{p.count}</td>
                    <td className="py-2 pr-3 text-right">{money(p.priceBuy || 0)}</td>
                    <td className="py-2 text-right">{money(p.priceSell || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-bold text-slate-800 mb-3">Sales ({inPeriod.length})</h3>
        {inPeriod.length === 0 ? (
          <p className="text-xs text-slate-400">No sales recorded in this period. Use “Record a sale” here or the 💰 button on a product.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-3 font-semibold">Date</th><th className="py-2 pr-3 font-semibold">Product</th><th className="py-2 pr-3 font-semibold">Platform</th>
                <th className="py-2 pr-3 font-semibold text-right">Price</th><th className="py-2 pr-3 font-semibold text-right">Fee</th><th className="py-2 pr-3 font-semibold text-right">Cost</th>
                <th className="py-2 pr-3 font-semibold text-right">Profit</th><th className="py-2 pr-3 font-semibold">Supplier</th><th className="py-2 font-semibold" />
              </tr></thead>
              <tbody>
                {inPeriod.map((s) => (
                  <tr key={s.id} className="border-b border-slate-50 align-top">
                    <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">{new Date(s.soldAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-3 text-slate-800 font-medium max-w-xs"><span className="line-clamp-2">{s.productTitle}</span>{s.note && <span className="block text-slate-400">{s.note}</span>}</td>
                    <td className="py-2 pr-3">{s.platform}</td>
                    <td className="py-2 pr-3 text-right">{money(s.salePrice)}</td>
                    <td className="py-2 pr-3 text-right text-slate-500">{money(s.feeAmount)}</td>
                    <td className="py-2 pr-3 text-right text-slate-500">{money(s.buyCost)}</td>
                    <td className={`py-2 pr-3 text-right font-bold ${s.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(s.profit)}</td>
                    <td className="py-2 pr-3 text-slate-600">{s.supplierSeller ? `${s.supplierSeller} (${s.supplierSource})` : s.supplierSource || '—'}</td>
                    <td className="py-2 whitespace-nowrap text-right">
                      <button onClick={() => toggleProblem(s)} title="Mark that the buyer had a problem with this account (counts against the supplier)"
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer mr-1 ${s.accountProblem ? 'bg-red-50 text-red-700 border-red-200' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
                        {s.accountProblem ? '⚠ Problem' : 'Problem?'}
                      </button>
                      <button onClick={() => removeSaleRow(s)} title="Delete this sale" className="px-2 py-0.5 rounded border border-slate-200 text-[10px] text-slate-500 hover:text-red-600 cursor-pointer">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <RecordSaleModal products={products} onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); (window as any).showToast?.('Sale recorded', 'success'); load(); }} />
      )}
    </div>
  );
}
