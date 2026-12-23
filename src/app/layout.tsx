'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import './globals.css';


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const [brokenCount, setBrokenCount] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  // Global toast function
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  useEffect(() => {
    (window as any).showToast = showToast;
  }, []);

  useEffect(() => {
    const loadBrokenCount = async () => {
      try {
        const res = await fetch('/api/products');
        if (!res.ok) return;
        const products = await res.json();
        const count = Array.isArray(products)
          ? products.filter((p: { isBuyLinkBroken?: boolean }) => p.isBuyLinkBroken === true).length
          : 0;
        setBrokenCount(count);
      } catch { /* silent */ }
    };
    loadBrokenCount();
  }, [pathname]); // refresh count when navigating back from broken-links page

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col sm:flex-row bg-gray-100 text-slate-950 font-sans">

        {/* Desktop Sidebar (Floating Capsule) */}
        <aside className="hidden sm:flex w-20 flex-col justify-between items-center py-8 border border-slate-200 bg-white m-4 rounded-lg sticky top-4 h-[calc(100vh-2rem)] shrink-0 select-none">
          {/* Top: Logo */}
          <div className="flex flex-col items-center">
            <Link href="/" className="group">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-xl hover:bg-emerald-500 transition-colors">
                GP
              </div>
            </Link>
          </div>

          {/* Center: Navigation Links */}
          <nav className="flex flex-col gap-8 items-center">
            {/* Dashboard Page */}
            <Link href="/dashboard" title="Dashboard" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/dashboard'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Bar Chart SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
                </svg>
              </div>
              {pathname === '/dashboard' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Products Page (Home) */}
            <Link href="/" title="Products Inventory" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Controller SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                </svg>
              </div>
              {pathname === '/' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Categories Page */}
            <Link href="/categories" title="Game Categories" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/categories'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Tag / Category SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              {pathname === '/categories' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Platforms Page */}
            <Link href="/platforms" title="Selling Platforms" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/platforms'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Key / Credentials SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m-5 8a3 3 0 11-6 0 3 3 0 016 0zm6-3v2m0 0h-2m2 0h2m-6-1h3.5" />
                </svg>
              </div>
              {pathname === '/platforms' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Extractor Page */}
            <Link href="/extractor" title="Itemku Extractor" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/extractor'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Funnel/Filter SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
              </div>
              {pathname === '/extractor' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Supplier Extractor Page (FunPay / Eldorado) */}
            <Link href="/funpay-extractor" title="Supplier Extractor (FunPay / Eldorado)" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/funpay-extractor'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Globe / Network SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
              </div>
              {pathname === '/funpay-extractor' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Monitoring Page */}
            <Link href="/monitoring" title="Marketplace Viewer" className="relative group">
              <div className={`p-3 rounded-lg transition-colors ${pathname === '/monitoring'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Desktop Monitor SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              {pathname === '/monitoring' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-600 rounded-r-lg" />
              )}
            </Link>

            {/* Broken Links Page */}
            <Link href="/broken-links" title="Broken Buy Links" className="relative group">
              <div className={`p-3 rounded-lg transition-colors relative ${pathname === '/broken-links'
                ? 'bg-red-50 text-red-600'
                : 'text-slate-400 hover:bg-slate-50 hover:text-slate-650'
                }`}>
                {/* Broken Link SVG */}
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                {brokenCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </div>
              {pathname === '/broken-links' && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-red-500 rounded-r-lg" />
              )}
            </Link>
          </nav>

        </aside>

        {/* Mobile Bottom Navigation (Collapsible capsule) */}
        <nav className="flex sm:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 justify-around items-center px-6 z-55 rounded-t-lg">
          <Link href="/dashboard">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/dashboard' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Dashboard</span>
            </div>
          </Link>

          <Link href="/">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Products</span>
            </div>
          </Link>

          <Link href="/categories">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/categories' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Categories</span>
            </div>
          </Link>

          <Link href="/platforms">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/platforms' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m-5 8a3 3 0 11-6 0 3 3 0 016 0zm6-3v2m0 0h-2m2 0h2m-6-1h3.5" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Platforms</span>
            </div>
          </Link>

          <Link href="/extractor">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/extractor' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Itemku</span>
            </div>
          </Link>

          <Link href="/funpay-extractor">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/funpay-extractor' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Supply</span>
            </div>
          </Link>

          <Link href="/monitoring">
            <div className={`p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/monitoring' ? 'text-emerald-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span className="text-[10px] font-semibold mt-0.5">Monitor</span>
            </div>
          </Link>

          <Link href="/broken-links">
            <div className={`relative p-2 rounded-lg flex flex-col items-center justify-center ${pathname === '/broken-links' ? 'text-red-600' : 'text-slate-400'
              }`}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              {brokenCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />
              )}
              <span className="text-[10px] font-semibold mt-0.5">Broken</span>
            </div>
          </Link>
        </nav>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-8 overflow-y-auto min-w-0 pb-24 sm:pb-8">
          {children}
        </main>
        {/* Toast Notification Container */}
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full sm:w-80 select-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 shadow-xl transition-all duration-300 animate-slide-in ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : toast.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{toast.type === 'success' ? '✅' : toast.type === 'error' ? '⚠️' : 'ℹ️'}</span>
                <span className="text-xs font-semibold">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer select-none"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </body>
    </html>
  );
}
