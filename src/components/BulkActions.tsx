'use client';

import React, { useState } from 'react';
import type { Product } from '@/types';

const OPTIONS = [
  { value: 'price-set', label: 'Set sell price to $', input: 'number' },
  { value: 'price-multiply', label: 'Multiply sell price by ×', input: 'number' },
  { value: 'price-add', label: 'Add to sell price $ (negative lowers)', input: 'number' },
  { value: 'price-suggest', label: 'Apply pricing rule from Settings', input: 'none' },
  { value: 'in-prod', label: 'Mark in production', input: 'bool' },
  { value: 'published', label: 'Source listing published (stock sync)', input: 'bool' },
  { value: 'pause', label: 'Pause live listings (G2G / U7 by API)', input: 'none' },
] as const;

type Props = { ids: number[]; onUpdated: (products: Product[], message: string) => void; onError: (message: string) => void };

/** One-change-to-many-products control for the selection bar on the products page. */
export default function BulkActions({ ids, onUpdated, onError }: Props) {
  const [action, setAction] = useState<(typeof OPTIONS)[number]['value']>('price-multiply');
  const [num, setNum] = useState('');
  const [flag, setFlag] = useState(true);
  const [busy, setBusy] = useState(false);
  const opt = OPTIONS.find((o) => o.value === action)!;

  const apply = async () => {
    if (opt.input === 'number' && num.trim() === '') return onError('Enter a value first.');
    if (action === 'pause' && !window.confirm(`Pause the live listings of ${ids.length} product(s)?`)) return;
    setBusy(true);
    try {
      const value = opt.input === 'number' ? Number(num) : opt.input === 'bool' ? flag : undefined;
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action, value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk update failed');
      onUpdated(data.products || [], data.message || 'Done');
      setNum('');
    } catch (err: any) {
      onError(err.message || 'Bulk update failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={action} onChange={(e) => setAction(e.target.value as any)} aria-label="Bulk action"
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none">
        {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {opt.input === 'number' && (
        <input type="number" step="0.01" value={num} onChange={(e) => setNum(e.target.value)} aria-label="Value"
          placeholder={action === 'price-multiply' ? '1.10' : '0.00'}
          className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
      )}
      {opt.input === 'bool' && (
        <select value={flag ? 'yes' : 'no'} onChange={(e) => setFlag(e.target.value === 'yes')} aria-label="Value"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none">
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      )}
      <button type="button" onClick={apply} disabled={busy}
        className="rounded-lg bg-slate-800 hover:bg-slate-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 cursor-pointer">
        {busy ? 'Applying…' : `Apply to ${ids.length}`}
      </button>
    </div>
  );
}
