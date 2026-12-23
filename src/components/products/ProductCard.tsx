'use client';

import React from 'react';
import type { PlatformSell, Product } from '@/types';

type InProdPlatform = 'G2G' | 'Z2U' | 'Eldorado';

// Prices without float noise: 89.361702 -> "89.36", 30 -> "30".
const fmt = (n: number) => String(Math.round((Number(n) || 0) * 100) / 100);

type Props = {
  product: Product;
  categoryName: string;
  isSelected: boolean;
  onToggleSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenGallery: () => void;
  onRecordSale: () => void;
  onTogglePlatformInProd: (platform: InProdPlatform) => void;
  onPublishOffer: (row: PlatformSell) => void;
  onDeleteOffer: (row: PlatformSell) => void;
};

/** One product in the products grid. */
export default function ProductCard({
  product, categoryName, isSelected, onToggleSelect, onEdit, onDelete, onOpenGallery, onRecordSale,
  onTogglePlatformInProd, onPublishOffer, onDeleteOffer,
}: Props) {
  // Calculate totals
  const totalStock = (product.platformSellList || []).reduce((acc, p) => acc + (p.countSell || 0), 0);
  const profit = product.priceSell - product.priceBuy;

  // Find first active sell link
  const activePlat = (product.platformSellList || []).find(p => p.isSell && p.link) || (product.platformSellList || []).find(p => p.link);
  const sellLink = activePlat ? activePlat.link : null;


  return (
    <div
      key={product.id}
      className={`flex flex-col justify-between rounded-lg border bg-white hover:shadow-sm transition-all duration-200 group relative p-5 space-y-4 ${isSelected
        ? 'border-violet-400 shadow-md shadow-violet-100 ring-2 ring-violet-300/40'
        : 'border-slate-200/70 hover:border-emerald-500'
        }`}
    >
      {/* Header Row: Category Badge & Stock Status */}
      <div className="flex justify-between items-center gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {/* Broken link warning status circle */}
          {product.isBuyLinkBroken && (
            <div className="relative flex h-2.5 w-2.5 items-center justify-center cursor-help group/tooltip shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-600"></span>
              <div className="hidden group-hover/tooltip:block absolute left-5 top-1/2 -translate-y-1/2 bg-slate-900 text-white text-[10px] py-0.5 px-2 rounded-lg whitespace-nowrap z-30 font-semibold border border-slate-700">
                ⚠️ Listing Link Broken (404)
              </div>
            </div>
          )}
          <span className="inline-flex items-center rounded-lg bg-slate-50 border border-slate-150 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500 truncate select-none">
            {categoryName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold uppercase tracking-wider select-none ${(product.count !== undefined ? product.count : totalStock) > 0 ? 'text-emerald-600' : 'text-red-500'
            }`}>
            {(product.count !== undefined ? product.count : totalStock) > 0 ? `Qty: ${product.count !== undefined ? product.count : totalStock} (Listed: x${totalStock})` : 'Out of Stock'}
          </span>
        </div>
      </div>

      {/* Title & Description Block */}
      <div className="space-y-1">
        <h3 className="text-base font-extrabold text-slate-800 group-hover:text-emerald-600 transition-colors line-clamp-1">
          {product.title}
        </h3>
        {product.isPublished === false && (
          <span className="inline-flex w-fit rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
            Source not published
          </span>
        )}
        {product.isCheckAllTime === true && (
          <span className="inline-flex w-fit rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
            5 min buy-link check
          </span>
        )}
        <p className="text-xs text-slate-450 line-clamp-2 min-h-8 leading-relaxed">
          {product.description || 'No description provided.'}
        </p>
      </div>

      {/* Simple & Modern Pricing Dashboard */}
      <div className="flex items-center justify-between py-2 border-t border-b border-slate-100 text-xs select-none">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">Buy:</span>
          <span className="font-semibold text-slate-650 flex items-center gap-0.5">
            ${fmt(product.priceBuy)}
            {product.buyLink && (
              <a
                href={product.buyLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-600 hover:text-emerald-500 underline text-[10px] font-bold"
                title="View source listing"
              >
                ↗
              </a>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">Sell:</span>
          <span className="font-bold text-slate-800">${fmt(product.priceSell)}</span>
        </div>
        <div className="flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100/50">
          <span className="text-[10px] font-extrabold text-emerald-700">{profit < 0 ? '-' : '+'}${fmt(Math.abs(profit))}</span>
        </div>
      </div>

      {/* Simple Horizontal Markets List */}
      <div className="space-y-1.5">
        <span className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider select-none">Market Listings</span>
        {!product.platformSellList || product.platformSellList.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No platforms configured</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(product.platformSellList || []).map((plat, idx) => {
              const isG2G = plat.platform.toLowerCase() === 'g2g';
              const hasOfferId = !!plat.offerId;

              return (
                <div key={idx} className="inline-flex items-center gap-1">
                  <a
                    href={plat.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50/20 hover:border-emerald-500/30 transition-all text-slate-600 hover:text-emerald-700 font-medium cursor-pointer"
                  >
                    <span className={`w-1 h-1 rounded-full ${plat.isSell ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}></span>
                    <span>{plat.platform}</span>
                    <span className="text-[9px] text-slate-400">x{plat.countSell} @ ${fmt(plat.priceSell)}</span>
                  </a>
                  {(isG2G || plat.platform.toLowerCase() === 'u7pay' || plat.platform.toLowerCase() === 'u7buy') && hasOfferId && (
                    <div className="flex gap-0.5">
                      {(plat.platform.toLowerCase() === 'u7pay' || plat.platform.toLowerCase() === 'u7buy') && (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onPublishOffer(plat);
                          }}
                          title={`Publish ${plat.platform} Offer ${plat.offerId}`}
                          className="w-5 h-5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-650 flex items-center justify-center border border-emerald-200 text-[10px] cursor-pointer font-bold transition-colors"
                        >
                          🚀
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDeleteOffer(plat);
                        }}
                        title={`${isG2G ? 'Delist' : 'Deactivate'} ${plat.platform} Offer ${plat.offerId}`}
                        className="w-5 h-5 rounded-md bg-red-50 hover:bg-red-100 text-red-650 flex items-center justify-center border border-red-200 text-[10px] cursor-pointer font-bold transition-colors"
                      >
                        🗑️
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Platform In-Production Toggles */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 pb-1.5 border-t border-slate-100/50">
        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider select-none w-full mb-0.5">Production Status</span>

        {/* G2G Switch */}
        <label className="flex items-center gap-1.5 cursor-pointer group">
          <div className="relative">
            <input
              type="checkbox"
              checked={product.isInProdG2G === true}
              onChange={() => onTogglePlatformInProd('G2G')}
              className="sr-only"
            />
            <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdG2G ? 'bg-violet-600' : 'bg-slate-200'
              }`}></div>
            <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdG2G ? 'transform translate-x-4' : ''
              }`}></div>
          </div>
          <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">G2G</span>
        </label>

        {/* Z2U Switch */}
        <label className="flex items-center gap-1.5 cursor-pointer group">
          <div className="relative">
            <input
              type="checkbox"
              checked={product.isInProdZ2U === true}
              onChange={() => onTogglePlatformInProd('Z2U')}
              className="sr-only"
            />
            <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdZ2U ? 'bg-violet-600' : 'bg-slate-200'
              }`}></div>
            <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdZ2U ? 'transform translate-x-4' : ''
              }`}></div>
          </div>
          <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">Z2U</span>
        </label>

        {/* Eldorado Switch */}
        <label className="flex items-center gap-1.5 cursor-pointer group">
          <div className="relative">
            <input
              type="checkbox"
              checked={product.isInProdEldorado === true}
              onChange={() => onTogglePlatformInProd('Eldorado')}
              className="sr-only"
            />
            <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdEldorado ? 'bg-violet-600' : 'bg-slate-200'
              }`}></div>
            <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdEldorado ? 'transform translate-x-4' : ''
              }`}></div>
          </div>
          <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">ELD</span>
        </label>

      </div>

      {/* Card footer: Action Buttons */}
      <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-50">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect();
            }}
            title="Select for Excel generation"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg border font-bold transition-all cursor-pointer select-none ${
              isSelected
                ? 'bg-violet-50 border-violet-200 text-violet-750 hover:bg-violet-100'
                : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
            }`}
          >
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => {}} // handled by button onClick
              className="h-4 w-4 rounded border-slate-350 text-violet-650 focus:ring-violet-500 pointer-events-none accent-violet-650"
            />
            <span>Select</span>
          </button>

          {/* Record Sale Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRecordSale();
            }}
            title="Record a sale of this account"
            className="h-7 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center transition-colors cursor-pointer font-bold text-xs"
          >
            💰 Sold
          </button>

          {/* Copy Title Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(product.title);
              (window as any).showToast('Title copied to clipboard!');
            }}
            title="Copy Title"
            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
          >
            T
          </button>

          {/* Copy Description Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(product.description || '');
              (window as any).showToast('Description copied to clipboard!');
            }}
            title="Copy Description"
            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
          >
            D
          </button>

          {/* Copy Price Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(String(product.priceSell));
              (window as any).showToast('Price copied to clipboard!');
            }}
            title="Copy Price"
            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
          >
            P
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {product.sellInfo && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(product.sellInfo || '');
                (window as any).showToast('Credentials copied to clipboard!');
              }}
              title="Copy Sell Credentials"
              className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer font-bold text-[10px]"
            >
              🔑
            </button>
          )}
          {((product.images && product.images.length > 0) || product.image) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenGallery();
              }}
              title="View Gallery"
              className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            title="Edit Account"
            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-slate-100 hover:text-slate-800 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete Account"
            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-red-650 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
