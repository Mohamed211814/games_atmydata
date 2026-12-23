'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Product, Category } from '@/types';
import { useRouter } from 'next/navigation';

type CheckedLink = { id: number; title: string; url: string; reason: string };

export default function BrokenLinksPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkProgress, setCheckProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [fixingId, setFixingId] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<CheckedLink[]>([]);
  const [hasRunCheck, setHasRunCheck] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/categories')
      ]);
      if (!prodRes.ok || !catRes.ok) throw new Error('Failed to load data');
      const prodData: Product[] = await prodRes.json();
      const catData: Category[] = await catRes.json();
      setProducts(prodData);
      setCategories(catData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleRunCheck = async () => {
    setChecking(true);
    setError(null);
    setCheckResults([]);
    setCheckProgress(null);

    // Show a progress estimate using the current Funpay products count
    const total = products.filter(
      (p) =>
        p.buyLink?.trim() &&
        /funpay|eldorado/i.test(p.buyLink) &&
        (selectedCategoryId === 'all' || p.categoryId === selectedCategoryId)
    ).length;
    setCheckProgress({ done: 0, total });

    // Simulate progress increments while waiting (server processes sequentially)
    let done = 0;
    const progressInterval = setInterval(() => {
      done = Math.min(done + 1, total - 1);
      setCheckProgress({ done, total });
    }, 1200);

    try {
      const res = await fetch('/api/products/check-buy-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId: selectedCategoryId }),
      });
      const data = await res.json();
      clearInterval(progressInterval);
      if (!res.ok) throw new Error(data.error || 'Check failed');

      const results: CheckedLink[] = Array.isArray(data.failedLinks) ? data.failedLinks : [];
      setCheckResults(results);
      setCheckProgress({ done: total, total });
      setLastCheckedAt(new Date().toLocaleTimeString());
      setHasRunCheck(true);

      await fetchProducts();

      const count = results.length;
      setSuccessMsg(
        `Checked ${data.totalChecked} products. ${count === 0 ? 'All pages render correctly.' : `${count} page${count > 1 ? 's' : ''} render as broken.`}`
      );
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err: unknown) {
      clearInterval(progressInterval);
      setError(err instanceof Error ? err.message : 'Check failed');
    } finally {
      setChecking(false);
      setTimeout(() => setCheckProgress(null), 3000);
    }
  };

  const handleMarkFixed = async (product: Product) => {
    setFixingId(product.id);
    setError(null);
    try {
      const updated = { ...product, isBuyLinkBroken: false, isCheckAllTime: true };
      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update product');
      }
      await fetchProducts();
      setSuccessMsg(`"${product.title}" marked as fixed — monitoring resumed.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setFixingId(null);
    }
  };

  const [pausing, setPausing] = useState(false);

  // Live listings of yours (not the supplier's own FunPay row).
  const liveRows = (p: Product) => (p.platformSellList || []).filter((r) => r.isSell === true && r.platform.toLowerCase() !== 'funpay');

  const handlePause = async (targets: Product[]) => {
    const ids = targets.filter((p) => liveRows(p).length > 0).map((p) => p.id);
    if (ids.length === 0) return;
    if (!window.confirm(`Pause the live listings of ${ids.length} product(s)? G2G and U7 listings are paused through their APIs; others are listed for you to pause by hand.`)) return;
    setPausing(true);
    setError(null);
    try {
      const res = await fetch('/api/products/pause-listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, reason: 'supplier link broken' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pause failed');
      const all = (data.results || []).flatMap((r: any) => r.results);
      const ok = all.filter((r: any) => r.ok).length;
      const manual = all.filter((r: any) => !r.ok).map((r: any) => r.platform);
      await fetchProducts();
      setSuccessMsg(`Paused ${ok} listing(s).${manual.length ? ` Pause by hand on: ${[...new Set(manual)].join(', ')}.` : ''}`);
      setTimeout(() => setSuccessMsg(null), 8000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Pause failed');
    } finally {
      setPausing(false);
    }
  };

  const handleMute = async (product: Product) => {
    setFixingId(product.id);
    setError(null);
    try {
      const updated = { ...product, isBuyLinkBroken: true, isCheckAllTime: false };
      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update product');
      }
      await fetchProducts();
      setSuccessMsg(`"${product.title}" muted — won't alert again.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setFixingId(null);
    }
  };

  // Build display list from check results (if a check has been run) or from persisted broken flags
  const checkResultMap = new Map(checkResults.map((r) => [r.id, r.reason]));

  const allWithBuyLink = products.filter(
    (p) =>
      p.buyLink?.trim() &&
      /funpay|eldorado/i.test(p.buyLink) &&
      (selectedCategoryId === 'all' || p.categoryId === selectedCategoryId)
  );

  const displayList: (Product & { reason: string })[] = hasRunCheck
    ? // After a check: show only what rendered as broken
      checkResults
        .map((r) => {
          const prod = products.find((p) => p.id === r.id);
          return prod ? { ...prod, reason: r.reason } : null;
        })
        .filter((x): x is Product & { reason: string } => x !== null)
        .filter((p) => selectedCategoryId === 'all' || p.categoryId === selectedCategoryId)
    : // Before any check: show persisted broken products
      products
        .filter(
          (p) =>
            p.isBuyLinkBroken === true &&
            p.buyLink?.trim() &&
            /funpay|eldorado/i.test(p.buyLink) &&
            (selectedCategoryId === 'all' || p.categoryId === selectedCategoryId)
        )
        .map((p) => ({ ...p, reason: 'Previously detected as broken — run check to verify' }));

  const filtered = displayList.filter(
    (p) =>
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.buyLink || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-red-200 border-t-red-600 rounded-full animate-spin" />
          <p className="text-slate-500 font-medium text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  const brokenCount = hasRunCheck
    ? checkResults.filter((r) => {
        const prod = products.find((p) => p.id === r.id);
        return prod ? selectedCategoryId === 'all' || prod.categoryId === selectedCategoryId : false;
      }).length
    : products.filter(
        (p) => p.isBuyLinkBroken && (selectedCategoryId === 'all' || p.categoryId === selectedCategoryId)
      ).length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
              <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">Broken Buy Links</h1>
          </div>
          <p className="text-sm text-slate-500">
            Fetches and reads every buy link page render — URL working or not doesn't matter, only what the page shows.
            {lastCheckedAt && (
              <span className="ml-2 text-xs font-medium text-slate-400">Last check: {lastCheckedAt}</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold bg-slate-100 text-slate-600">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            {allWithBuyLink.length} to check
          </span>
          {brokenCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold bg-red-50 text-red-700">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              {brokenCount} broken
            </span>
          )}

          {filtered.some((p) => liveRows(p).length > 0) && (
            <button
              type="button"
              onClick={() => handlePause(filtered)}
              disabled={pausing}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
            >
              {pausing ? 'Pausing…' : `⏸ Pause all live listings (${filtered.filter((p) => liveRows(p).length > 0).length})`}
            </button>
          )}

          <button
            type="button"
            id="run-page-render-check"
            onClick={handleRunCheck}
            disabled={checking}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60 transition-colors"
          >
            {checking ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Checking pages…
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Check Page Renders
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── Checking progress banner ── */}
      {checking && checkProgress && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin shrink-0" />
              <p className="text-sm font-semibold text-slate-700">Reading page renders…</p>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {checkProgress.done} / {checkProgress.total}
            </span>
          </div>
          {/* Progress bar */}
          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-slate-700 transition-all duration-700"
              style={{ width: checkProgress.total > 0 ? `${Math.round((checkProgress.done / checkProgress.total) * 100)}%` : '0%' }}
            />
          </div>
          <p className="text-xs text-slate-400">Each URL is fetched and its rendered content is scanned — HTTP status is ignored.</p>
        </div>
      )}

      {/* ── Notifications ── */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 font-medium">
          <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {successMsg}
        </div>
      )}

      {/* ── Search & Filter ── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            id="broken-links-search"
            type="text"
            placeholder="Search by title or URL…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent"
          />
        </div>
        <div className="w-full sm:w-64 shrink-0">
          <select
            id="broken-links-category"
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent cursor-pointer font-medium text-slate-700"
          >
            <option value="all">📂 All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Empty state ── */}
      {displayList.length === 0 && !checking && (
        <div className="flex flex-col items-center justify-center text-center py-20 px-6 rounded-2xl bg-white border border-slate-200">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-slate-700 mb-1">
            {hasRunCheck ? 'All Pages Render Correctly' : 'No Broken Links on Record'}
          </h2>
          <p className="text-sm text-slate-500 max-w-sm">
            {hasRunCheck
              ? 'Every monitored buy link was fetched and its page content looks healthy.'
              : 'Run a check to fetch and read each monitored buy link\'s rendered page content.'}
          </p>
          <button
            type="button"
            onClick={handleRunCheck}
            disabled={checking}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Check Page Renders
          </button>
        </div>
      )}

      {/* ── No search results ── */}
      {displayList.length > 0 && filtered.length === 0 && (
        <div className="text-center py-12 text-slate-400 text-sm font-medium">
          No results match &ldquo;{searchTerm}&rdquo;
        </div>
      )}

      {/* ── Results list ── */}
      {filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((product) => {
            const isActing = fixingId === product.id;
            const reason = checkResultMap.get(product.id) || product.reason;
            const category = categories.find((c) => c.id === product.categoryId);

            return (
              <div
                key={product.id}
                className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">

                  {/* Thumbnail */}
                  <div className="w-14 h-14 rounded-xl bg-slate-100 shrink-0 overflow-hidden flex items-center justify-center border border-slate-200">
                    {(product.images?.[0] || product.image) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.images?.[0] || product.image}
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <svg className="w-6 h-6 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                      </svg>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <h3 className="text-base font-bold text-slate-800">{product.title}</h3>
                      {category && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                          📂 {category.name}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        Page renders broken
                      </span>
                    </div>

                    {/* What the page showed */}
                    <p className="text-xs font-medium text-red-600 mb-2 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      {reason}
                    </p>

                    {liveRows(product).length > 0 && (
                      <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2 inline-block">
                        Still listed for sale on {liveRows(product).map((r) => r.platform).join(', ')}
                      </p>
                    )}

                    {/* URL */}
                    {product.buyLink && (
                      <a
                        href={product.buyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 break-all underline underline-offset-2 transition-colors"
                      >
                        <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                        {product.buyLink}
                      </a>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      id={`view-${product.id}`}
                      onClick={() => router.push(`/?openProduct=${product.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      Edit
                    </button>

                    <button
                      type="button"
                      id={`fixed-${product.id}`}
                      onClick={() => handleMarkFixed(product)}
                      disabled={isActing}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                    >
                      {isActing ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      )}
                      Mark Fixed
                    </button>

                    {liveRows(product).length > 0 && (
                      <button
                        type="button"
                        onClick={() => handlePause([product])}
                        disabled={pausing}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 transition-colors"
                      >
                        ⏸ Pause listings
                      </button>
                    )}

                    <button
                      type="button"
                      id={`mute-${product.id}`}
                      onClick={() => handleMute(product)}
                      disabled={isActing}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                      </svg>
                      Mute
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Footer ── */}
      {displayList.length > 0 && (
        <p className="text-xs text-slate-400 text-center pb-4">
          Detection is based solely on what each buy link page actually renders — HTTP status codes are ignored.
        </p>
      )}
    </div>
  );
}
