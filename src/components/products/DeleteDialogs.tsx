'use client';

import React from 'react';

/** Confirmation before deleting one product. */
export function ConfirmDeleteDialog({ title, onCancel, onConfirm }: { title: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div className="bg-white border border-slate-200 w-full max-w-md rounded-lg p-6 flex flex-col justify-between">
        <div className="flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Delete Product Listing</h3>
            <p className="text-sm text-slate-500 mt-2">
              Are you sure you want to delete <strong className="text-slate-700 font-semibold">"{title}"</strong>?
              This action is permanent and cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-350 px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-650 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 transition-all cursor-pointer"
          >
            Delete Listing
          </button>
        </div>
      </div>
    </div>
  );
}

/** Confirmation before deleting all products, or all of one category. */
export function DeleteAllDialog({ heading, what, busy, onCancel, onConfirm }: {
  heading: string; what: string; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div className="bg-white border border-red-200 w-full max-w-md rounded-xl p-6 shadow-2xl flex flex-col justify-between">
        <div className="flex items-start gap-3">
          <span className="text-3xl">⚠️</span>
          <div>
            <h3 className="text-lg font-extrabold text-red-650">{heading}</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="text-red-700 font-bold">{what}</strong>{' '}
              from the database?
            </p>
            <p className="text-xs text-red-500 font-semibold mt-2">
              ⚠️ This operation cannot be undone!
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-350 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-red-650 px-5 py-2 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50 transition-all cursor-pointer shadow-md shadow-red-200 flex items-center gap-2"
          >
            {busy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Deleting...
              </>
            ) : (
              <>
                <span>🗑️</span>
                <span>Confirm Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
