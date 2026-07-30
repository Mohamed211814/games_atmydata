'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Product, Category } from '@/types';

export default function DashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePlatformIndex, setActivePlatformIndex] = useState<number | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [productsRes, categoriesRes] = await Promise.all([
          fetch('/api/products'),
          fetch('/api/categories')
        ]);

        if (!productsRes.ok || !categoriesRes.ok) {
          throw new Error('Failed to load dashboard data');
        }

        const productsData = await productsRes.json();
        const categoriesData = await categoriesRes.json();

        setProducts(productsData);
        setCategories(categoriesData);
      } catch (err: any) {
        console.error(err);
        setError('Failed to fetch dashboard data. Please try again later.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // 1. Calculate general stats
  const totalGames = products.length;
  const totalCategories = categories.length;

  const outOfStockCount = products.filter(p => {
    const totalStock = (p.platformSellList || []).reduce((acc, plat) => acc + (plat.countSell || 0), 0);
    return totalStock === 0;
  }).length;

  const sellingGamesCount = products.filter(p => {
    return (p.platformSellList || []).some(plat => (plat.countSell || 0) > 0);
  }).length;

  // 2. Games per category & selling count of this category
  const categorySellingStats = categories.map(cat => {
    const categoryProducts = products.filter(p => p.categoryId === cat.id);
    const totalCount = categoryProducts.length;
    const sellingCount = categoryProducts.filter(p => 
      (p.platformSellList || []).some(plat => (plat.countSell || 0) > 0)
    ).length;

    return {
      id: cat.id,
      name: cat.name,
      totalCount,
      sellingCount
    };
  })
  .filter(item => item.totalCount > 0)
  .sort((a, b) => b.totalCount - a.totalCount);

  // 3. Selling Listings per platform calculations
  const platformStatsMap: Record<string, { activeListings: number; totalStock: number }> = {};
  
  products.forEach(product => {
    const platformList = product.platformSellList || [];
    platformList.forEach(plat => {
      if (!plat.platform) return;
      const name = plat.platform.trim();
      if (!platformStatsMap[name]) {
        platformStatsMap[name] = { activeListings: 0, totalStock: 0 };
      }
      if ((plat.countSell || 0) > 0) {
        platformStatsMap[name].activeListings += 1;
      }
      platformStatsMap[name].totalStock += (plat.countSell || 0);
    });
  });

  const getPlatformColors = (platformName: string) => {
    const name = platformName.toLowerCase();
    if (name.includes('g2g')) {
      return {
        stroke: 'stroke-orange-500 hover:stroke-orange-400',
        bg: 'bg-orange-500',
        text: 'text-orange-600',
        lightBg: 'bg-orange-50',
        border: 'border-orange-200'
      };
    }
    if (name.includes('z2u')) {
      return {
        stroke: 'stroke-blue-500 hover:stroke-blue-400',
        bg: 'bg-blue-500',
        text: 'text-blue-600',
        lightBg: 'bg-blue-50',
        border: 'border-blue-200'
      };
    }
    if (name.includes('eldorado')) {
      return {
        stroke: 'stroke-amber-500 hover:stroke-amber-400',
        bg: 'bg-amber-500',
        text: 'text-amber-600',
        lightBg: 'bg-amber-50',
        border: 'border-amber-200'
      };
    }
    if (name.includes('u7pay') || name.includes('u7buy')) {
      return {
        stroke: 'stroke-purple-650 hover:stroke-purple-500',
        bg: 'bg-purple-600',
        text: 'text-purple-600',
        lightBg: 'bg-purple-50',
        border: 'border-purple-200'
      };
    }
    if (name.includes('playhub')) {
      return {
        stroke: 'stroke-pink-500 hover:stroke-pink-400',
        bg: 'bg-pink-500',
        text: 'text-pink-600',
        lightBg: 'bg-pink-50',
        border: 'border-pink-200'
      };
    }
    return {
      stroke: 'stroke-slate-500 hover:stroke-slate-400',
      bg: 'bg-slate-500',
      text: 'text-slate-650',
      lightBg: 'bg-slate-50',
      border: 'border-slate-200'
    };
  };

  const rawPlatformStats = Object.entries(platformStatsMap).map(([name, stats]) => ({
    name,
    activeListings: stats.activeListings,
    totalStock: stats.totalStock
  }));

  const totalActiveListings = rawPlatformStats.reduce((acc, p) => acc + p.activeListings, 0);

  let accumulatedPercent = 0;
  const platformStats = rawPlatformStats
    .sort((a, b) => b.activeListings - a.activeListings)
    .map((p) => {
      const colors = getPlatformColors(p.name);
      const percentage = totalActiveListings > 0 ? (p.activeListings / totalActiveListings) * 100 : 0;
      
      // Circumference of our donut circle is 2 * PI * r = 2 * PI * 36 = 226.19
      const strokeLength = (percentage / 100) * 226.19;
      const strokeOffset = 226.19 - strokeLength + (accumulatedPercent / 100) * 226.19;
      
      accumulatedPercent += percentage;

      return {
        ...p,
        percentage,
        strokeLength,
        strokeOffset,
        colors
      };
    });

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        {/* Header Skeleton */}
        <div className="space-y-3">
          <div className="h-8 bg-slate-200 rounded-lg w-1/4"></div>
          <div className="h-4 bg-slate-200 rounded-lg w-1/3"></div>
        </div>

        {/* Stats Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 p-6 rounded-lg h-32 space-y-4">
              <div className="flex justify-between items-center">
                <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                <div className="w-10 h-10 bg-slate-200 rounded-full"></div>
              </div>
              <div className="h-8 bg-slate-200 rounded w-1/3"></div>
            </div>
          ))}
        </div>

        {/* Charts Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 p-6 rounded-lg h-[400px] lg:col-span-2"></div>
          <div className="bg-white border border-slate-200 p-6 rounded-lg h-[400px] lg:col-span-1"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-6 text-center text-red-800 space-y-3 max-w-lg mx-auto mt-12">
        <span className="text-3xl">⚠️</span>
        <h3 className="text-lg font-bold">Dashboard Error</h3>
        <p className="text-sm font-semibold">{error}</p>
        <button 
          onClick={() => window.location.reload()}
          className="mt-2 inline-flex items-center px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg text-sm transition-all cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Inventory Analytics Dashboard
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Real-time metrics, listing distributions, and category analytics for game catalog.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Total Games */}
        <div className="relative bg-white border border-slate-200 rounded-lg p-6 transition-all duration-300 overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-650 rounded-l-lg" />
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-400">Total Games</p>
              <p className="text-3xl font-extrabold text-slate-800 mt-2">{totalGames}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-650 flex items-center justify-center font-semibold text-lg select-none">
              🎮
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
            <span>Entire product catalog</span>
            <Link href="/" className="text-emerald-600 hover:underline font-semibold flex items-center gap-0.5">
              View Items ➔
            </Link>
          </div>
        </div>

        {/* Total Categories */}
        <div className="relative bg-white border border-slate-200 rounded-lg p-6 transition-all duration-300 overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-650 rounded-l-lg" />
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-400">Total Categories</p>
              <p className="text-3xl font-extrabold text-slate-800 mt-2">{totalCategories}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-semibold text-lg select-none">
              🏷️
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
            <span>Unique game brands</span>
            <Link href="/categories" className="text-blue-600 hover:underline font-semibold flex items-center gap-0.5">
              Manage ➔
            </Link>
          </div>
        </div>

        {/* Out of Stock */}
        <div className="relative bg-white border border-slate-200 rounded-lg p-6 transition-all duration-300 overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-650 rounded-l-lg" />
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-400">Out of Stock</p>
              <p className="text-3xl font-extrabold text-slate-800 mt-2">{outOfStockCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-semibold text-lg select-none">
              ⚠️
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
            <span>No listing stock left</span>
            <Link 
              href="/?stock=out_of_stock" 
              className="text-rose-650 hover:underline font-semibold flex items-center gap-0.5"
            >
              Filter list ➔
            </Link>
          </div>
        </div>

        {/* Selling Count */}
        <div className="relative bg-white border border-slate-200 rounded-lg p-6 transition-all duration-300 overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500 rounded-l-lg" />
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-400">Active Selling Listings</p>
              <p className="text-3xl font-extrabold text-slate-800 mt-2">{sellingGamesCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-semibold text-lg select-none">
              💰
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
            <span>Items with active offers</span>
            <Link 
              href="/?selling=selling" 
              className="text-amber-600 hover:underline font-semibold flex items-center gap-0.5"
            >
              View Selling ➔
            </Link>
          </div>
        </div>
      </div>

      {/* Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Category inventory and active selling breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between lg:col-span-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
              <span>📊</span> Category Inventory & Sales Breakdown
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Shows total games listed per category (bar length) and the portion actively selling (green segments).
            </p>
          </div>

          {categorySellingStats.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-16 text-slate-400 text-sm font-medium">
              No categories have game accounts listed yet.
            </div>
          ) : (
            <div className="space-y-5 max-h-[420px] overflow-y-auto pr-2 flex-1">
              {categorySellingStats.map((item) => {
                const maxTotalCount = Math.max(...categorySellingStats.map(c => c.totalCount));
                
                // Outer bar width represents the total count of games relative to the largest category
                const outerBarWidthPercent = maxTotalCount > 0 ? (item.totalCount / maxTotalCount) * 100 : 0;
                
                // Inner green segment represents the percentage of selling games in this specific category
                const sellingRatioPercent = item.totalCount > 0 ? (item.sellingCount / item.totalCount) * 100 : 0;
                const notSellingRatioPercent = 100 - sellingRatioPercent;

                return (
                  <div key={item.id} className="group">
                    <div className="flex justify-between items-center text-xs mb-1">
                      <span className="font-semibold text-slate-700 group-hover:text-emerald-650 transition-colors">
                        {item.name}
                      </span>
                      <span className="font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[10px] flex items-center gap-1.5">
                        <span className="text-emerald-650 font-bold">{item.sellingCount} selling</span>
                        <span className="text-slate-300">/</span>
                        <span>{item.totalCount} total</span>
                      </span>
                    </div>
                    
                    {/* Visual relative bar */}
                    <div 
                      className="transition-all duration-500 ease-out"
                      style={{ width: `${outerBarWidthPercent}%` }}
                    >
                      <div className="w-full bg-slate-200 h-3.5 rounded-full overflow-hidden flex">
                        {item.sellingCount > 0 && (
                          <div 
                            className="bg-emerald-650 h-full rounded-l-full transition-all duration-500 ease-out"
                            style={{ 
                              width: `${sellingRatioPercent}%`,
                              borderRadius: item.sellingCount === item.totalCount ? '9999px' : '9999px 0 0 9999px'
                            }}
                            title={`${item.sellingCount} of ${item.totalCount} games selling`}
                          />
                        )}
                        {item.totalCount - item.sellingCount > 0 && (
                          <div 
                            className="bg-slate-350 h-full transition-all duration-500 ease-out"
                            style={{ 
                              width: `${notSellingRatioPercent}%`,
                              borderRadius: item.sellingCount === 0 ? '9999px' : '0 9999px 9999px 0'
                            }}
                            title={`${item.totalCount - item.sellingCount} of ${item.totalCount} games not selling`}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Simple Legend */}
          {categorySellingStats.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-4 text-[10px] text-slate-400 font-medium select-none">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded bg-emerald-650" />
                <span>Actively Selling Games</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded bg-slate-350" />
                <span>Not Selling / Stocked Games</span>
              </div>
              <div className="text-[9px] text-slate-300 italic ml-auto">
                * Bar length indicates total games in category relative to each other.
              </div>
            </div>
          )}
        </div>

        {/* Donut Chart / Platform Breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between lg:col-span-1">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
              <span>🥧</span> Platform Offer Distribution
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Distribution of active listings and stock units across selling marketplaces.
            </p>
          </div>

          {platformStats.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-16 text-slate-400 text-sm font-medium">
              No platform accounts listed for sale.
            </div>
          ) : (
            <div className="flex flex-col items-center justify-around gap-6 flex-1">
              
              {/* Custom SVG Donut Chart */}
              <div className="relative w-40 h-40 flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    className="stroke-slate-100 fill-none"
                    strokeWidth="10"
                  />
                  {platformStats.map((item, idx) => (
                    <circle
                      key={item.name}
                      cx="50"
                      cy="50"
                      r="36"
                      className={`fill-none transition-all duration-300 ease-in-out ${item.colors.stroke} ${
                        activePlatformIndex === idx ? 'stroke-[12px]' : 'stroke-[10px]'
                      }`}
                      strokeWidth="10"
                      strokeDasharray="226.19"
                      strokeDashoffset={item.strokeOffset}
                      onMouseEnter={() => setActivePlatformIndex(idx)}
                      onMouseLeave={() => setActivePlatformIndex(null)}
                    />
                  ))}
                </svg>
                
                {/* Center text showing overall stats or hovered section */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2 select-none pointer-events-none">
                  {activePlatformIndex !== null ? (
                    <>
                      <span className={`text-[10px] font-bold ${platformStats[activePlatformIndex].colors.text}`}>
                        {platformStats[activePlatformIndex].name}
                      </span>
                      <span className="text-lg font-extrabold text-slate-800">
                        {platformStats[activePlatformIndex].activeListings}
                      </span>
                      <span className="text-[9px] text-slate-400">
                        ({platformStats[activePlatformIndex].percentage.toFixed(0)}%)
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-400 text-[9px] uppercase font-semibold">Total Offers</span>
                      <span className="text-xl font-extrabold text-slate-800">{totalActiveListings}</span>
                      <span className="text-[9px] text-slate-400">listings active</span>
                    </>
                  )}
                </div>
              </div>

              {/* Legends & Extra metrics */}
              <div className="space-y-2 w-full">
                {platformStats.map((item, idx) => (
                  <div 
                    key={item.name}
                    className={`flex items-center justify-between p-1.5 rounded-lg border transition-all duration-200 ${
                      activePlatformIndex === idx 
                        ? `${item.colors.lightBg} ${item.colors.border} scale-[1.01]` 
                        : 'border-transparent hover:bg-slate-50'
                    }`}
                    onMouseEnter={() => setActivePlatformIndex(idx)}
                    onMouseLeave={() => setActivePlatformIndex(null)}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded-full ${item.colors.bg}`} />
                      <span className="text-xs font-bold text-slate-700">{item.name}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-800">
                        {item.activeListings} active
                      </div>
                      <div className="text-[9px] text-slate-400 font-medium">
                        Stock: {item.totalStock}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>

      </div>
    </div>
  );
}
