'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { Product } from '@/types';
import type { SupplierRow } from '@/lib/suppliers';
import { supplierKey, supplierSourceOf } from '@/lib/suppliers';
import { money } from '@/lib/pricing';

type SortKey = 'bought' | 'sold' | 'profit' | 'problemRate' | 'spend';

const pct = (n: number) => `${Math.round(n * 100)}%`;

export default function SuppliersPage() {
  const [rows, setRows] = useState<SupplierRow[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>('bought');
  const [selected, setSelected] = useState<string | null>(null);
  const [flagId, setFlagId] = useState('');
  const [flagReason, setFlagReason] = useState('');

  const load = async () => {
    const [s, p] = await Promise.all([fetch('/api/suppliers').then((r) => r.json()), fetch('/api/products').then((r) => r.json())]);
    setRows(Array.isArray(s) ? s : []);
    setProducts(Array.isArray(p) ? p : []);
  };
  useEffect(() => { load(); }, []);

  const sorted = useMemo(() => [...(rows || [])].sort((a, b) => (b[sortKey] as number) - (a[sortKey] as number)), [rows, sortKey]);
  const flagged = products.filter((p) => p.supplierProblem);
  const selectedRow = rows?.find((r) => r.key === selected);
  const selectedProducts = selected ? products.filter((p) => supplierKey(supplierSourceOf(p), p.supplierSeller) === selected) : [];

  const setProblem = async (id: number, problem: string) => {
    const res = await fetch('/api/products/supplier-problem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, problem }) });
    const data = await res.json();
    if (!res.ok) (window as any).showToast?.(data.error || 'Failed', 'error');
    else (window as any).showToast?.(problem ? 'Flagged as a bad account' : 'Flag cleared', 'success');
    load();
  };

  const th = (key: SortKey, label: string) => (
    <th className="px-3 py-2 font-semibold text-right">
      <button onClick={() => setSortKey(key)} className={`uppercase tracking-wider cursor-pointer ${sortKey === key ? 'text-slate-900' : 'hover:text-slate-700'}`}
        aria-sort={sortKey === key ? 'descending' : undefined}>
        {label}{sortKey === key ? ' ↓' : ''}
      </button>
    </th>
  );

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Supplier Scorecard</h1>
        <p className="mt-2 text-sm text-slate-500">
          How each seller you buy from has worked out: accounts bought, sold, profit, and bad accounts. Seller names are recorded for products
          created from the supply extractor; older products are grouped by marketplace only.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        {rows === null ? (
          <div className="h-48 animate-pulse bg-slate-50" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-500 py-12 text-center">No products or sales yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold uppercase tracking-wider">Supplier</th>
                {th('bought', 'Bought')}
                {th('spend', 'Spend')}
                {th('sold', 'Sold')}
                {th('profit', 'Profit')}
                {th('problemRate', 'Bad accounts')}
                <th className="px-3 py-2 font-semibold uppercase tracking-wider text-right">Links gone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((r) => (
                <tr key={r.key} onClick={() => setSelected(r.key === selected ? null : r.key)}
                  className={`cursor-pointer ${r.key === selected ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}`}>
                  <td className="px-3 py-2">
                    <span className="font-semibold text-slate-800">{r.seller || <span className="text-slate-400 font-normal">seller not recorded</span>}</span>
                    <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{r.source}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-900">{r.bought}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.spend)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-900">{r.sold}</td>
                  <td className={`px-3 py-2 text-right tabular-nums font-semibold ${r.profit < 0 ? 'text-red-700' : 'text-slate-900'}`}>
                    {money(r.profit)}{r.profit < 0 && ' loss'}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.problems > 0 ? (
                      <span className={`font-bold ${r.problemRate >= 0.2 ? 'text-red-700' : 'text-amber-700'}`}>⚠ {r.problems} ({pct(r.problemRate)})</span>
                    ) : <span className="text-slate-400">0</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">{r.brokenLinks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selectedRow && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-800">
            Products from {selectedRow.seller || 'unrecorded sellers'} ({selectedRow.source})
          </h2>
          {selectedProducts.length === 0 ? (
            <p className="text-sm text-slate-500">Only sales of deleted products are recorded for this supplier.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {selectedProducts.map((p) => (
                <li key={p.id} className="py-2 flex flex-wrap items-center gap-2 justify-between">
                  <span className="min-w-0 flex-1 text-slate-700 truncate" title={p.title}>{p.title}</span>
                  <span className="text-xs text-slate-500 tabular-nums">bought {money(p.priceBuy)} · stock {p.count}</span>
                  {p.supplierProblem
                    ? <button onClick={() => setProblem(p.id, '')} className="text-xs font-bold text-red-700 hover:underline cursor-pointer">⚠ {p.supplierProblem} · clear</button>
                    : <button onClick={() => { const r = window.prompt(`What was wrong with "${p.title}"?`, 'Account recovered by seller'); if (r) setProblem(p.id, r); }}
                        className="text-xs font-bold text-slate-500 hover:text-red-700 cursor-pointer">Flag bad account</button>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-800">Flag a bad account</h2>
          <p className="text-xs text-slate-500 mt-1">
            Use this when a bought account turns out bad (recovered by the seller, wrong details, banned). It counts against the supplier here and
            shows as a warning on their listings in the supply extractor. Problems reported by buyers are flagged on the Sales page.
          </p>
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <select value={flagId} onChange={(e) => setFlagId(e.target.value)} aria-label="Product"
            className="md:w-1/2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none">
            <option value="">Choose a product…</option>
            {products.filter((p) => !p.supplierProblem).map((p) => <option key={p.id} value={p.id}>{p.title.slice(0, 90)}</option>)}
          </select>
          <input value={flagReason} onChange={(e) => setFlagReason(e.target.value)} placeholder="What went wrong, e.g. recovered by seller" aria-label="Reason"
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
          <button disabled={!flagId || !flagReason.trim()}
            onClick={async () => { await setProblem(Number(flagId), flagReason); setFlagId(''); setFlagReason(''); }}
            className="px-4 py-2 rounded-lg text-sm font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 cursor-pointer">
            Flag
          </button>
        </div>
        {flagged.length > 0 && (
          <ul className="divide-y divide-slate-100 text-sm border-t border-slate-100">
            {flagged.map((p) => (
              <li key={p.id} className="py-2 flex flex-wrap gap-2 justify-between items-center">
                <span className="min-w-0 flex-1 truncate text-slate-700" title={p.title}>{p.title}</span>
                <span className="text-xs text-red-700">⚠ {p.supplierProblem}</span>
                <button onClick={() => setProblem(p.id, '')} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">Clear</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
