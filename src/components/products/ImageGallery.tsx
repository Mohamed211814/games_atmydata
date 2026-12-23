'use client';

import React, { useState } from 'react';
import type { Product } from '@/types';

/** Full-screen screenshot viewer for one product. */
export default function ImageGallery({ product, onClose }: { product: Product; onClose: () => void }) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <div
            className="bg-slate-950 border border-slate-800 w-full max-w-3xl rounded-lg overflow-hidden flex flex-col justify-between relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex justify-between items-center px-4 py-3 border-b border-slate-900 bg-slate-900/90 select-none">
              <h3 className="text-sm font-bold text-slate-200 truncate pr-8">
                📷 {product.title} - Screenshot Gallery
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white text-lg font-bold transition-colors cursor-pointer w-6 h-6 flex items-center justify-center rounded-full hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Main Image View */}
            <div className="relative flex-1 flex items-center justify-center min-h-[350px] max-h-[500px] p-4 select-none">
              {(() => {
                const prodImages = product.images || (product.image ? [product.image] : []);
                const currentImg = prodImages[activeImageIndex];
                if (!currentImg) return <p className="text-slate-500 text-sm">No images uploaded.</p>;

                return (
                  <>
                    <img
                      src={currentImg}
                      alt={`Gallery view ${activeImageIndex + 1}`}
                      className="max-w-full max-h-[460px] object-contain rounded-lg border border-slate-850 shadow-lg"
                    />

                    {/* Navigation arrows */}
                    {prodImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex((prev) => (prev === 0 ? prodImages.length - 1 : prev - 1))}
                          className="absolute left-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-850 text-white flex items-center justify-center text-xs font-bold transition-colors shadow cursor-pointer hover:border-emerald-500"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex((prev) => (prev === prodImages.length - 1 ? 0 : prev + 1))}
                          className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-850 text-white flex items-center justify-center text-xs font-bold transition-colors shadow cursor-pointer hover:border-emerald-500"
                        >
                          ▶
                        </button>
                      </>
                    )}

                    {/* Counter */}
                    <div className="absolute bottom-6 bg-slate-900/95 border border-slate-850 px-3 py-1 rounded-lg text-xs font-semibold text-slate-300 shadow">
                      {activeImageIndex + 1} / {prodImages.length}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Thumbnails list at bottom */}
            {(() => {
              const prodImages = product.images || (product.image ? [product.image] : []);
              if (prodImages.length <= 1) return null;

              return (
                <div className="flex gap-2 p-3 bg-slate-900/95 border-t border-slate-900 overflow-x-auto justify-center">
                  {prodImages.map((img, index) => (
                    <button
                      key={index}
                      onClick={() => setActiveImageIndex(index)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${activeImageIndex === index ? 'border-emerald-500 scale-105 shadow-md' : 'border-slate-800 opacity-60 hover:opacity-100 hover:border-slate-700'
                        }`}
                    >
                      <img src={img} alt={`Thumbnail ${index + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
  );
}
