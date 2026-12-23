'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { AppSettings, Product, Sale } from '@/types';
import { SELLING_PLATFORM_NAMES, feePercentFor, money, profitFor } from '@/lib/pricing';

type Props = {
  products: Product[];
  initialProductId?: number | null;
  onClose: () => void;
  onSaved: (sale: Sale) => void;
};

const inputCls = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none';
const labelCls = 'block text-xs font-semibold text-slate-500 uppercase tracking-wider';

export default function RecordSaleModal({ products, initialProductId, onClose, onSaved }: Props) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [productId, setProductId] = useState<number | ''>(initialProductId ?? '');
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('G2G');
  const [salePrice, setSalePrice] = useState('');
  const [feePercent, setFeePercent] = useState('');
  const [buyCost, setBuyCost] = useState('');
  const [soldAt, setSoldAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [reduceStock, setReduceStock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = products.find((p) => p.id === productId) || null;

  useEffect(() => {
    fetch('/api/settings').then((r) => r.json()).then(setSettings).catch(() => setSettings(null));
  }, []);

  // Prefill from the product: the platform it is listed on, its price and cost.
  useEffect(() => {
    if (!product) return;
    const listed = (product.platformSellList || []).find((r) => r.isSell && SELLING_PLATFORM_NAMES.some((n) => n.toLowerCase() === r.platform.toLowerCase()));
    if (listed) setPlatform(listed.platform);
    setSalePrice(String(listed?.priceSell || product.priceSell || ''));
    setBuyCost(String(product.priceBuy ?? ''));
  }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (settings) setFeePercent(String(feePercentFor(settings.platformFees, platform)));
  }, [platform, settings]);

  const preview = useMemo(() => {
    const price = Number(salePrice), cost = Number(buyCost), fee = Number(feePercent);
    if (!(price > 0)) return null;
    return profitFor(price, Number.isFinite(cost) ? cost : 0, Number.isFinite(fee) ? fee : 0);
  }, [salePrice, buyCost, feePercent]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => !q || p.title.toLowerCase().includes(q)).slice(0, 50);
  }, [products, search]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) { setError('Choose the product that sold.'); return; }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id, platform, salePrice: Number(salePrice), feePercent, buyCost,
          soldAt: soldAt ? new Date(`${soldAt}T12:00:00`).toISOString() : undefined, note, reduceStock,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record sale');
      onSaved(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record sale');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-800">💰 Record a sale</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Close">✕</button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {!initialProductId && (
            <div>
              <label className={labelCls}>Product</label>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" className={inputCls} />
              <select value={productId} onChange={(e) => setProductId(e.target.value ? Number(e.target.value) : '')} size={5} className={`${inputCls} text-xs`}>
                {matches.map((p) => <option key={p.id} value={p.id}>{p.title} — stock {p.count ?? 0}</option>)}
              </select>
            </div>
          )}
          {product && <p className="text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">{product.title}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Sold on</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={inputCls}>
                {SELLING_PLATFORM_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Date</label>
              <input type="date" value={soldAt} onChange={(e) => setSoldAt(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Sale price ($)</label>
              <input type="number" step="0.01" min="0" required value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Platform fee (%)</label>
              <input type="number" step="0.1" min="0" max="90" value={feePercent} onChange={(e) => setFeePercent(e.target.value)} className={inputCls} />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>What you paid for it ($)</label>
              <input type="number" step="0.01" min="0" value={buyCost} onChange={(e) => setBuyCost(e.target.value)} className={inputCls} />
            </div>
          </div>

          {settings && !settings.feesConfigured && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Platform fees are not set yet, so the fee defaults to 0%. Set them once in <a href="/settings" className="underline font-semibold">Settings</a>.
            </p>
          )}

          {preview && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 border border-slate-200 py-2"><div className="text-[10px] uppercase text-slate-500 font-semibold">Fee</div><div className="text-sm font-bold text-slate-800">{money(preview.feeAmount)}</div></div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 py-2"><div className="text-[10px] uppercase text-slate-500 font-semibold">Profit</div><div className={`text-sm font-bold ${preview.profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(preview.profit)}</div></div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 py-2"><div className="text-[10px] uppercase text-slate-500 font-semibold">Margin</div><div className="text-sm font-bold text-slate-800">{preview.marginPercent === null ? '—' : `${preview.marginPercent.toFixed(0)}%`}</div></div>
            </div>
          )}

          <div>
            <label className={labelCls}>Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Order number, buyer…" className={inputCls} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={reduceStock} onChange={(e) => setReduceStock(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600" />
            Reduce stock by 1
          </label>
          {error && <p className="text-sm font-semibold text-red-600">⚠️ {error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4 bg-slate-50/70 rounded-b-xl">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving || !product} className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving…' : 'Record sale'}
          </button>
        </div>
      </form>
    </div>
  );
}
