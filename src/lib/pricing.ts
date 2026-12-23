// Pure pricing helpers, shared by pages and API routes (no server imports here).
import type { AppSettings, PricingSettings } from '@/types';

import { SELLING_PLATFORM_NAMES } from '@/lib/platforms';
export { SELLING_PLATFORM_NAMES };

export function feePercentFor(fees: Record<string, number>, platform: string): number {
  const key = platform.toLowerCase() === 'u7buy' ? 'u7pay' : platform.toLowerCase();
  const match = Object.entries(fees).find(([name]) => name.toLowerCase() === key);
  return match ? Number(match[1]) || 0 : 0;
}

export function roundPrice(price: number, rounding: PricingSettings['rounding']): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (rounding === 'whole') return Math.ceil(price);
  if (rounding === '99') return Math.max(0.99, Math.ceil(price) - 0.01);
  return Math.round(price * 100) / 100;
}

/**
 * Suggested sell price for an account bought at buyCost.
 * - multiplier mode: buy x multiplier (the old fixed 3x behaviour)
 * - margin mode: the price at which you keep marginPercent profit on the buy price
 *   after the platform fee:  sell = buy x (1 + margin) / (1 - fee)
 * Without a platform, the highest configured selling-platform fee is used, so the
 * margin holds wherever the account is listed.
 */
export function suggestSellPrice(buyCost: number, settings: Pick<AppSettings, 'pricing' | 'platformFees'>, platform?: string): number {
  const { pricing, platformFees } = settings;
  if (!(buyCost > 0)) return 0;
  if (pricing.mode === 'multiplier') return roundPrice(buyCost * pricing.multiplier, pricing.rounding);
  const fee = platform
    ? feePercentFor(platformFees, platform)
    : Math.max(0, ...SELLING_PLATFORM_NAMES.map((p) => feePercentFor(platformFees, p)));
  const feeShare = Math.min(fee, 90) / 100;
  return roundPrice((buyCost * (1 + pricing.marginPercent / 100)) / (1 - feeShare), pricing.rounding);
}

/** Profit and margin of selling at salePrice on a platform with feePercent. */
export function profitFor(salePrice: number, buyCost: number, feePercent: number) {
  const feeAmount = Math.round(salePrice * feePercent) / 100;
  const profit = Math.round((salePrice - feeAmount - buyCost) * 100) / 100;
  const marginPercent = buyCost > 0 ? (profit / buyCost) * 100 : null;
  return { feeAmount, profit, marginPercent };
}

/** When a product was added: createdAt, or the timestamp most product ids are made from. */
export function productAddedAt(p: { id: number; createdAt?: string }): Date | null {
  if (p.createdAt) return new Date(p.createdAt);
  return p.id > 1_500_000_000_000 && p.id < 4_000_000_000_000 ? new Date(p.id) : null;
}

export const money = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
