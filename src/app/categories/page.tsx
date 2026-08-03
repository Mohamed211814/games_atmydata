'use client';

import React, { useState, useEffect } from 'react';
import { Category, Product } from '@/types';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryName, setCategoryName] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Fetch categories and products (to count products per category)
  useEffect(() => {
    async function fetchData() {
      try {
        const [catRes, prodRes] = await Promise.all([
          fetch('/api/categories'),
          fetch('/api/products')
        ]);

        if (!catRes.ok || !prodRes.ok) {
          throw new Error('Failed to fetch data');
        }
        
        const catData = await catRes.json();
        const prodData = await prodRes.json();

        setCategories(catData);
        setProducts(prodData);
      } catch (err: unknown) {
        console.error(err);
        setError('Could not load categories. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Form submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: categoryName }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create category');
      }

      setCategories((prev) => [...prev, data]);
      setCategoryName('');
      setSuccessMsg(`Category "${data.name}" added successfully!`);
      
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Helper to count games/products in a category
  const getProductCount = (catId: number) => {
    return products.filter((p) => p.categoryId === catId).length;
  };

  const handleDeleteCategoryProducts = async (catId: number, catName: string) => {
    const gameCount = getProductCount(catId);
    if (gameCount === 0) {
      if ((window as any).showToast) {
        (window as any).showToast(`Category "${catName}" has no products to delete.`, 'error');
      }
      return;
    }

    if (!window.confirm(`Are you sure you want to delete ALL ${gameCount} product listing(s) for "${catName}" from data.json?`)) {
      return;
    }

    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/products', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ categoryId: catId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete products');
      }

      setProducts((prev) => prev.filter((p) => p.categoryId !== catId));
      setSuccessMsg(`All ${gameCount} product(s) for "${catName}" deleted from data file.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete products.');
    }
  };

  const handleDeleteCategory = async (catId: number, catName: string) => {
    // Client-side verification for user experience
    const gameCount = getProductCount(catId);
    if (gameCount > 0) {
      if (window.confirm(`Category "${catName}" has ${gameCount} active product(s). Would you like to delete all its products first, and then delete the category?`)) {
        await handleDeleteCategoryProducts(catId, catName);
      } else {
        return;
      }
    }

    if (!window.confirm(`Are you sure you want to delete category "${catName}"?`)) {
      return;
    }

    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/categories', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: catId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete category');
      }

      setCategories((prev) => prev.filter((c) => c.id !== catId));
      setSuccessMsg(`Category "${catName}" deleted successfully.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Game Categories
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Manage categories to classify your reselling game accounts and products.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Column: Categories List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <span>🗂️</span> Existing Categories ({categories.length})
            </h2>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></div>
                <p className="text-slate-500 text-sm">Loading categories...</p>
              </div>
            ) : categories.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-200 rounded-lg">
                <span className="text-3xl">📭</span>
                <p className="mt-2 text-sm text-slate-600">No categories found.</p>
                <p className="text-xs text-slate-400 mt-1">Create one using the form on the right.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((category) => {
                  const gameCount = getProductCount(category.id);
                  return (
                    <div
                      key={category.id}
                      className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200 hover:border-emerald-500 transition-colors group"
                    >
                      <div className="flex flex-col">
                        <span className="text-slate-800 font-semibold group-hover:text-emerald-600 transition-colors">
                          {category.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                          ID: {String(category.id).slice(-4)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 border border-emerald-100 select-none">
                          {gameCount} {gameCount === 1 ? 'game' : 'games'}
                        </span>
                        {gameCount > 0 && (
                          <button
                            onClick={() => handleDeleteCategoryProducts(category.id, category.name)}
                            title={`Clear all ${gameCount} product listings for "${category.name}"`}
                            className="w-7 h-7 rounded-lg hover:bg-orange-50 hover:text-orange-600 flex items-center justify-center text-slate-400 transition-colors cursor-pointer"
                          >
                            🧹
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteCategory(category.id, category.name)}
                          title="Delete Category"
                          className="w-7 h-7 rounded-lg hover:bg-red-50 hover:text-red-650 flex items-center justify-center text-slate-400 transition-colors cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Add Category Form */}
        <div>
          <div className="sticky top-24 rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <span>➕</span> Add New Category
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                  Game / Category Name
                </label>
                <input
                  type="text"
                  id="name"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g. Clash of Clans, Roblox"
                  required
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                />
              </div>

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-650">
                  ⚠️ {error}
                </div>
              )}

              {successMsg && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-700">
                  ✅ {successMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !categoryName.trim()}
                className="w-full justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-550 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                    Saving...
                  </>
                ) : (
                  'Add Category'
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
