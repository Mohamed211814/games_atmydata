import { getDb } from '@/lib/db';
import { SELLING_PLATFORM_NAMES } from '@/lib/platforms';
import { AppSettings } from '@/types';
import { feePercentFor } from '@/lib/pricing';

export const DEFAULT_SETTINGS: AppSettings = {
  platformFees: Object.fromEntries(SELLING_PLATFORM_NAMES.map((n) => [n, 0])),
  feesConfigured: false,
  pricing: { mode: 'multiplier', multiplier: 3, marginPercent: 50, rounding: 'none' },
  jobs: { stockSyncMinutes: 10, buyLinkCheckMinutes: 5, savedSearchMinutes: 15 },
  autoPauseOnSupplierLoss: false,
  staleDays: 30,
};

export function getSettings(): AppSettings {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'app'").get() as { value: string } | undefined;
  if (!row) return structuredClone(DEFAULT_SETTINGS);
  const stored = JSON.parse(row.value) as Partial<AppSettings>;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    platformFees: { ...DEFAULT_SETTINGS.platformFees, ...(stored.platformFees || {}) },
    pricing: { ...DEFAULT_SETTINGS.pricing, ...(stored.pricing || {}) },
    jobs: { ...DEFAULT_SETTINGS.jobs, ...(stored.jobs || {}) },
  };
}

export function saveSettings(settings: AppSettings): void {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES ('app', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify(settings));
}

/** Fee percent for a platform name (case-insensitive; U7Buy counts as U7Pay). */
export function feeFor(settings: AppSettings, platform: string): number {
  return feePercentFor(settings.platformFees, platform);
}
