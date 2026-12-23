'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import './globals.css';

type NavItem = { href: string; title: string; short: string; icon: string; badge?: 'broken' | 'alerts' };

const NAV: NavItem[] = [
  { href: '/dashboard', title: 'Dashboard', short: 'Stats', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z' },
  { href: '/', title: 'Products Inventory', short: 'Products', icon: 'M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z' },
  { href: '/sales', title: 'Sales & Profit', short: 'Sales', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { href: '/categories', title: 'Game Categories', short: 'Games', icon: 'M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { href: '/platforms', title: 'Selling Platforms', short: 'Platforms', icon: 'M15 7a2 2 0 012 2m-5 8a3 3 0 11-6 0 3 3 0 016 0zm6-3v2m0 0h-2m2 0h2m-6-1h3.5' },
  { href: '/extractor', title: 'Itemku Extractor', short: 'Itemku', icon: 'M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z' },
  { href: '/funpay-extractor', title: 'Supplier Extractor (FunPay / Eldorado)', short: 'Supply', icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9' },
  { href: '/suppliers', title: 'Supplier Scorecard', short: 'Suppliers', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { href: '/monitoring', title: 'Marketplace Viewer', short: 'Viewer', icon: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
  { href: '/broken-links', title: 'Broken Buy Links', short: 'Broken', badge: 'broken', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1' },
  { href: '/alerts', title: 'Alerts', short: 'Alerts', badge: 'alerts', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
  { href: '/activity', title: 'Activity Log', short: 'Activity', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  { href: '/settings', title: 'Settings (fees, pricing, background jobs)', short: 'Settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z' },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const [brokenCount, setBrokenCount] = useState(0);
  const [alertCount, setAlertCount] = useState(0);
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

  // Badge counts: refresh on navigation and every minute
  useEffect(() => {
    const loadCounts = async () => {
      try {
        const [prodRes, alertRes] = await Promise.all([fetch('/api/products'), fetch('/api/alerts?unseen=1&limit=1')]);
        if (prodRes.ok) {
          const products = await prodRes.json();
          setBrokenCount(Array.isArray(products) ? products.filter((p: { isBuyLinkBroken?: boolean }) => p.isBuyLinkBroken === true).length : 0);
        }
        if (alertRes.ok) setAlertCount((await alertRes.json()).unseen || 0);
      } catch { /* silent */ }
    };
    loadCounts();
    const timer = setInterval(loadCounts, 60000);
    const onAlertsChanged = () => loadCounts();
    window.addEventListener('alerts-changed', onAlertsChanged);
    return () => { clearInterval(timer); window.removeEventListener('alerts-changed', onAlertsChanged); };
  }, [pathname]);

  const badgeCount = (item: NavItem) => (item.badge === 'broken' ? brokenCount : item.badge === 'alerts' ? alertCount : 0);
  const isActive = (item: NavItem) => (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href));
  const activeTone = (item: NavItem) => (item.badge === 'broken' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600');

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col sm:flex-row bg-gray-100 text-slate-950 font-sans">

        {/* Desktop Sidebar (Floating Capsule) */}
        <aside className="hidden sm:flex w-20 flex-col items-center py-6 gap-5 border border-slate-200 bg-white m-4 rounded-lg sticky top-4 h-[calc(100vh-2rem)] shrink-0 select-none">
          <Link href="/" className="group shrink-0">
            <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-xl hover:bg-emerald-500 transition-colors">
              GP
            </div>
          </Link>

          <nav className="flex flex-col gap-2 items-center overflow-y-auto min-h-0 px-2 scrollbar-thin">
            {NAV.map((item) => {
              const active = isActive(item);
              const count = badgeCount(item);
              return (
                <Link key={item.href} href={item.href} title={item.title} aria-label={item.title} className="relative group">
                  <div className={`p-2.5 rounded-lg transition-colors relative ${active ? activeTone(item) : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'}`}>
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                    </svg>
                    {count > 0 && (
                      item.badge === 'alerts'
                        ? <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">{count > 99 ? '99+' : count}</span>
                        : <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    )}
                  </div>
                  {active && (
                    <div className={`absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-lg ${item.badge === 'broken' ? 'bg-red-500' : 'bg-emerald-600'}`} />
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Bottom Navigation (scrolls sideways) */}
        <nav className="flex sm:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 items-center gap-1 px-2 z-55 rounded-t-lg overflow-x-auto">
          {NAV.map((item) => {
            const count = badgeCount(item);
            return (
              <Link key={item.href} href={item.href} className="shrink-0">
                <div className={`relative p-2 rounded-lg flex flex-col items-center justify-center w-16 ${isActive(item) ? (item.badge === 'broken' ? 'text-red-600' : 'text-emerald-600') : 'text-slate-400'}`}>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                  </svg>
                  {count > 0 && <span className="absolute top-1 right-3 w-2 h-2 rounded-full bg-red-500" />}
                  <span className="text-[10px] font-semibold mt-0.5">{item.short}</span>
                </div>
              </Link>
            );
          })}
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
