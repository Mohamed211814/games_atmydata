'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { ActivityEntry } from '@/types';

const TYPE_STYLE: Record<string, string> = {
  product: 'bg-sky-50 text-sky-800 border-sky-200',
  sale: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  stock: 'bg-violet-50 text-violet-800 border-violet-200',
  'buy-link': 'bg-red-50 text-red-800 border-red-200',
  listing: 'bg-amber-50 text-amber-800 border-amber-200',
};

function ActivityLog() {
  const router = useRouter();
  const params = useSearchParams();
  const type = params.get('type') || '';
  const productId = params.get('productId') || '';
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [types, setTypes] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams({ limit: '1000' });
    if (type) qs.set('type', type);
    if (productId) qs.set('productId', productId);
    setEntries(null);
    fetch(`/api/activity?${qs}`).then((r) => r.json()).then((d) => {
      setEntries(d.entries || []);
      setTypes(d.types || []);
    });
  }, [type, productId]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    router.replace(`/activity${next.toString() ? `?${next}` : ''}`);
  };

  const q = query.trim().toLowerCase();
  const shown = (entries || []).filter((e) => !q || e.message.toLowerCase().includes(q));

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Activity Log</h1>
        <p className="mt-2 text-sm text-slate-500">Every change: products, prices, stock, sales, listings and background checks.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3 sm:items-center">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search messages…" aria-label="Search activity"
          className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
        <select value={type} onChange={(e) => setParam('type', e.target.value)} aria-label="Filter by type"
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none">
          <option value="">All types</option>
          {types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        {productId && (
          <button onClick={() => setParam('productId', '')}
            className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 cursor-pointer">
            Product #{productId} ✕
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {entries === null ? (
          <div className="h-60 animate-pulse bg-slate-50" />
        ) : shown.length === 0 ? (
          <p className="text-sm text-slate-500 py-12 text-center">No activity matches.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2 font-semibold w-44">When</th>
                <th className="px-4 py-2 font-semibold w-28">Type</th>
                <th className="px-4 py-2 font-semibold">What happened</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="px-4 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(e.at).toLocaleString()}</td>
                  <td className="px-4 py-2">
                    <button onClick={() => setParam('type', e.type)}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer ${TYPE_STYLE[e.type] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                      {e.type}
                    </button>
                  </td>
                  <td className="px-4 py-2 text-slate-700 break-words">
                    {e.message}
                    {e.productId && !productId && (
                      <button onClick={() => setParam('productId', String(e.productId))}
                        className="ml-2 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer">history</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {entries && entries.length >= 1000 && (
          <p className="text-xs text-slate-400 px-4 py-2 border-t border-slate-100">Showing the latest 1000 entries.</p>
        )}
      </div>
    </div>
  );
}

export default function ActivityPage() {
  return (
    <Suspense fallback={<div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />}>
      <ActivityLog />
    </Suspense>
  );
}
