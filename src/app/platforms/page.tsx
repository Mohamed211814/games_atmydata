'use client';

import React, { useState, useEffect } from 'react';
import { PlatformConfig } from '@/types';
import Select, { StylesConfig } from 'react-select';

// Custom styling for react-select components inside the platform configuration form
const customSelectStyles: StylesConfig<any, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: 'white',
    borderColor: state.isFocused ? '#059669' : '#cbd5e1', // emerald-600 vs slate-300
    borderRadius: '0.5rem', // rounded-lg
    boxShadow: 'none',
    borderWidth: '1px',
    '&:hover': {
      borderColor: state.isFocused ? '#059669' : '#94a3b8',
    },
    minHeight: '34px',
    fontSize: '0.75rem',
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
  }),
  dropdownIndicator: (base) => ({
    ...base,
    padding: '2px',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#059669'
      : state.isFocused
        ? '#ecfdf5'
        : 'white',
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '0.75rem',
    cursor: 'pointer',
    padding: '6px 10px',
    '&:active': {
      backgroundColor: '#059669',
      color: 'white',
    }
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.5rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: 'none',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#0f172a',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};


export default function PlatformsPage() {
  const [configs, setConfigs] = useState<PlatformConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [userId, setUserId] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchConfigs() {
      try {
        const res = await fetch('/api/platforms');
        if (!res.ok) throw new Error('Failed to load platforms');
        const data = await res.json();
        setConfigs(data);
      } catch (err: any) {
        console.error(err);
        setError('Failed to fetch platform credentials list.');
      } finally {
        setLoading(false);
      }
    }
    fetchConfigs();
  }, []);

  const handleResetForm = () => {
    setName('');
    setApiKey('');
    setSecretKey('');
    setUserId('');
    setEditingId(null);
    setError(null);
  };

  const handleStartEdit = (config: PlatformConfig) => {
    setEditingId(config.id);
    setName(config.name);
    setApiKey(config.apiKey);
    setSecretKey(config.secretKey);
    setUserId(config.userId || '');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError('Platform name is required.');
      return;
    }
    if (!apiKey.trim()) {
      setError('API key is required.');
      return;
    }

    const nameLower = name.toLowerCase();
    const isPlayhub = nameLower === 'playhub';
    const isU7 = nameLower === 'u7pay' || nameLower === 'u7buy';
    const isPlayhubOrU7 = isPlayhub || isU7;

    if (!isPlayhubOrU7 && !secretKey.trim()) {
      setError('Secret key is required.');
      return;
    }
    if (isU7 && !userId.trim()) {
      setError('U7Buy AppId is required.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    const payload = {
      id: editingId || undefined,
      name: name.trim(),
      apiKey: apiKey.trim(),
      secretKey: isPlayhubOrU7 ? '' : secretKey.trim(),
      userId: isPlayhub ? '' : userId.trim() || undefined
    };

    try {
      const res = await fetch('/api/platforms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save configuration');
      }

      if (editingId) {
        setConfigs(prev => prev.map(c => c.id === editingId ? data : c));
        setSuccess(`Configuration for "${data.name}" updated successfully!`);
      } else {
        setConfigs(prev => [...prev, data]);
        setSuccess(`Configuration for "${data.name}" created successfully!`);
      }

      handleResetForm();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to save configuration details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number, platformName: string) => {
    if (!confirm(`Are you sure you want to delete credentials for "${platformName}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      const res = await fetch('/api/platforms', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete configuration');
      }

      setConfigs(prev => prev.filter(c => c.id !== id));
      setSuccess(`Credentials for "${platformName}" deleted.`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete credentials.');
    }
  };

  // Helper to mask secret keys
  const maskKey = (key: string) => {
    if (!key) return '';
    if (key.length <= 8) return '••••••••';
    return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Selling Platforms Config
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Configure API credentials and secret keys for external platforms (e.g. G2G OpenAPI) to enable auto-deletion.
        </p>
      </div>

      {success && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-250 p-4 text-sm text-emerald-800 font-semibold">
          ✅ {success}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-semibold flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-750 font-bold ml-2">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input Form Card */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit">
          <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-2.5">
            {editingId ? '📝 Edit Platform Key' : '➕ Add Platform Keys'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-550 uppercase tracking-wider">Platform Name</label>
              <Select
                options={[
                  { value: 'G2G', label: 'G2G' },
                  { value: 'PlayerAuctions', label: 'PlayerAuctions' },
                  { value: 'FunPay', label: 'FunPay' },
                  { value: 'Eldorado', label: 'Eldorado' },
                  { value: 'Z2U', label: 'Z2U' },
                  { value: 'U7Pay', label: 'U7Pay' },
                  { value: 'Playhub', label: 'Playhub' }
                ]}
                value={name ? { value: name, label: name } : null}
                onChange={(val: any) => setName(val ? val.value : '')}
                placeholder="Select Platform..."
                styles={customSelectStyles}
                menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                className="mt-1.5 text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-550 uppercase tracking-wider">
                {name.toLowerCase() === 'playhub'
                  ? 'Playhub Bearer Token'
                  : name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'
                    ? 'API Key (AppSecret)'
                    : 'API Key (g2g-api-key)'}
              </label>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  name.toLowerCase() === 'playhub'
                    ? 'e.g. eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
                    : name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'
                      ? 'e.g. 5VmcA3BXr0v2VfAxChW7D47LEO1aTZWhltchZx2W'
                      : 'e.g. 5d52cf41203c4f...'
                }
                required
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-550 uppercase tracking-wider">
                Secret Key (HMAC Salt) {(name.toLowerCase() === 'playhub' || name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy') && <span className="text-slate-400 text-[10px] lowercase normal-case">(optional)</span>}
              </label>
              <input
                type="text"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                placeholder={
                  name.toLowerCase() === 'playhub' || name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'
                    ? 'Not required'
                    : 'e.g. 9f5c2a38b...'
                }
                required={name.toLowerCase() !== 'playhub' && name.toLowerCase() !== 'u7pay' && name.toLowerCase() !== 'u7buy'}
                disabled={name.toLowerCase() === 'playhub' || name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs font-mono disabled:bg-slate-50 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-550 uppercase tracking-wider">
                {name.toLowerCase() === 'playhub'
                  ? 'Playhub User ID'
                  : name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'
                    ? 'U7Buy AppId'
                    : 'G2G User ID (g2g-user-id)'}
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder={
                  name.toLowerCase() === 'playhub'
                    ? 'Not required for Playhub'
                    : name.toLowerCase() === 'u7pay' || name.toLowerCase() === 'u7buy'
                      ? 'e.g. u7buy73a5eff2c74fe316'
                      : 'Required for G2G API calls'
                }
                disabled={name.toLowerCase() === 'playhub'}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs font-mono disabled:bg-slate-50 disabled:opacity-60"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-all disabled:opacity-50 cursor-pointer text-center"
              >
                {submitting ? 'Saving...' : editingId ? 'Update Credentials' : 'Add Configuration'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-500 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right: Configurations List Table */}
        <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-2.5">
            🔑 Saved Credentials
          </h2>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 space-y-2">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"></div>
              <p className="text-slate-400 text-xs font-medium">Loading credentials list...</p>
            </div>
          ) : configs.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 border border-dashed border-slate-200 rounded-lg select-none">
              <span className="text-3xl">🔑</span>
              <p className="mt-2 text-sm font-semibold text-slate-650">No API configurations saved yet</p>
              <p className="text-xs text-slate-400 mt-1">Configure credentials on the left to activate auto-listing updates.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-150 text-left text-xs">
                <thead>
                  <tr className="text-slate-500 uppercase tracking-wider font-bold select-none bg-slate-50/50">
                    <th className="py-2.5 px-3">Platform</th>
                    <th className="py-2.5 px-3">API Key</th>
                    <th className="py-2.5 px-3">Secret Key</th>
                    <th className="py-2.5 px-3">User ID</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {configs.map((config) => (
                    <tr key={config.id} className="hover:bg-slate-50/40">
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          {config.name}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500 text-[10px]" title={config.apiKey}>
                        {config.apiKey}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-400 text-[10px]" title={config.secretKey}>
                        {config.secretKey}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500 text-[10px]" title={config.userId}>
                        {config.userId || '-'}
                      </td>
                      <td className="py-3 px-3 text-right flex justify-end gap-1.5">
                        <button
                          onClick={() => handleStartEdit(config)}
                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
                          title="Edit Platform Config"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(config.id, config.name)}
                          className="w-6 h-6 rounded bg-red-50 hover:bg-red-100 text-red-650 transition-colors flex items-center justify-center font-bold cursor-pointer"
                          title="Delete Platform Config"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
