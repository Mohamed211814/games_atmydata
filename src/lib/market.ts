// Estimates what a supplier listing could resell for, from comparable Eldorado
// listings (their asking prices). Pure code: used by the extractor page and the
// background deal-alert job.

import { feePercentFor } from '@/lib/pricing';

const STOPWORDS = new Set([
  'account', 'accounts', 'acc', 'accs', 'the', 'and', 'with', 'for', 'of', 'in', 'on', 'to', 'a', 'an', 'or',
  'full', 'access', 'email', 'mail', 'original', 'orig', 'change', 'data', 'instant', 'delivery', 'auto', 'fast',
  'cheap', 'best', 'price', 'game', 'games', 'starter', 'stock', 'warranty', 'guarantee', 'new', 'all', 'any',
  'server', 'servers', 'linked', 'link', 'no', 'not', 'free', 'top', 'acc', 'akk', 'аккаунт',
]);

// Words that say little about an account's value on their own (regions, stores,
// "starter"). They still count, but much less than specific details.
const GENERIC = new Set([
  'eu', 'europe', 'na', 'america', 'americas', 'us', 'usa', 'asia', 'sea', 'tw', 'hk', 'cn', 'global', 'region',
  'epic', 'epicgames', 'steam', 'psn', 'ps', 'ps4', 'ps5', 'playstation', 'xbox', 'pc', 'mobile', 'ios', 'android',
  'hoyoverse', 'mihoyo', 'riot', 'starter', 'starting', 'newbie', 'fresh', 'reroll', 'endgame', 'main', 'level', 'lvl',
]);
const GENERIC_WEIGHT = 0.25;

/**
 * Lower-cased word tokens; keeps numbers and mixed tokens like "ar57" or "c6".
 * "85.000", "85,000" and "85k" all become "85000". Words in `ignore` (the game's
 * own name) are dropped.
 */
export function tokenize(text: string, ignore?: Set<string>): string[] {
  const normalized = text.toLowerCase().normalize('NFKD')
    .replace(/(\d)[.,\s](\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d+(?:\.\d+)?)\s?k\b/g, (_, n) => String(Math.round(parseFloat(n) * 1000)));
  const tokens = normalized.match(/[\p{L}\p{N}]+/gu) || [];
  return [...new Set(tokens.filter((t) => t.length > 1 && !STOPWORDS.has(t) && !ignore?.has(t)))];
}

export type MarketOffer = { title: string; price: number; link?: string };

export type MarketIndex = {
  offers: { tokens: string[]; price: number; title: string; link?: string }[];
  idf: Map<string, number>;
  ignore: Set<string>;
};

/** gameName: its words are ignored when comparing titles (every listing has them). */
export function buildMarketIndex(offers: MarketOffer[], gameName = ''): MarketIndex {
  const ignore = new Set(tokenize(gameName));
  const docs = offers.filter((o) => o.price > 0).map((o) => ({ ...o, tokens: tokenize(o.title, ignore) }));
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.tokens) df.set(t, (df.get(t) || 0) + 1);
  const idf = new Map<string, number>();
  for (const [t, n] of df) idf.set(t, Math.log(1 + docs.length / n));
  return { offers: docs, idf, ignore };
}

export type MarketEstimate = {
  price: number; // median asking price of the comparable listings
  low: number;
  high: number;
  comparables: number;
  similarity: number; // 0..1, average of the comparables used
  confidence: 'high' | 'medium' | 'low';
  examples: { title: string; price: number; link?: string }[];
};

const MIN_SIMILARITY = 0.22;
const MIN_COMPARABLES = 3;
const MAX_COMPARABLES = 8;

/**
 * Weighted Jaccard similarity: rare words (character names, ranks, primogem
 * counts) count more, generic words much less. Also returns how many specific
 * (non-generic) words the two titles share.
 */
function similarity(a: string[], b: string[], idf: Map<string, number>): { score: number; specificShared: number } {
  if (!a.length || !b.length) return { score: 0, specificShared: 0 };
  const setA = new Set(a), setB = new Set(b);
  const w = (t: string) => (idf.get(t) ?? Math.log(2)) * (GENERIC.has(t) ? GENERIC_WEIGHT : 1);
  let shared = 0, union = 0, specificShared = 0;
  for (const t of new Set([...a, ...b])) {
    union += w(t);
    if (setA.has(t) && setB.has(t)) {
      shared += w(t);
      if (!GENERIC.has(t)) specificShared++;
    }
  }
  return { score: union > 0 ? shared / union : 0, specificShared };
}

const MIN_SPECIFIC_SHARED = 2;

/** Large numbers in a title (currency amounts such as primogem or V-Bucks counts). */
const bigNumbers = (tokens: string[]) => tokens.filter((t) => /^\d+$/.test(t)).map(Number).filter((n) => n >= 1000);

/** When both titles state an amount, at least one pair must be within 30%. */
function amountsCompatible(a: number[], b: number[]): boolean {
  if (!a.length || !b.length) return true;
  return a.some((x) => b.some((y) => Math.abs(x - y) / Math.max(x, y) <= 0.3));
}

/** Resale estimate for one title, or null when there are too few similar listings. */
export function estimateResale(title: string, index: MarketIndex): MarketEstimate | null {
  const tokens = tokenize(title, index.ignore);
  if (tokens.filter((t) => !GENERIC.has(t)).length < MIN_SPECIFIC_SHARED) return null;
  const amounts = bigNumbers(tokens);
  const scored = index.offers
    .filter((o) => amountsCompatible(amounts, bigNumbers(o.tokens)))
    .map((o) => {
      const { score, specificShared } = similarity(tokens, o.tokens, index.idf);
      return { o, s: score, specificShared };
    })
    .filter((x) => x.s >= MIN_SIMILARITY && x.specificShared >= MIN_SPECIFIC_SHARED)
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_COMPARABLES);
  if (scored.length < MIN_COMPARABLES) return null;
  const prices = scored.map((x) => x.o.price).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  const median = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  const avgSim = scored.reduce((a, x) => a + x.s, 0) / scored.length;
  // Comparable prices far apart mean the titles matched but the accounts differ.
  const q1 = prices[Math.floor((prices.length - 1) / 4)], q3 = prices[Math.ceil(((prices.length - 1) * 3) / 4)];
  const spread = q1 > 0 ? q3 / q1 : Infinity;
  const confidence: MarketEstimate['confidence'] =
    avgSim >= 0.35 && scored.length >= 4 && spread <= 2 ? 'high'
      : avgSim >= 0.28 && spread <= 3 ? 'medium' : 'low';
  return {
    price: Math.round(median * 100) / 100,
    low: prices[0],
    high: prices[prices.length - 1],
    comparables: scored.length,
    similarity: avgSim,
    confidence,
    examples: scored.slice(0, 3).map((x) => ({ title: x.o.title, price: x.o.price, link: x.o.link })),
  };
}

/** Profit and margin if bought at buyPrice and resold at the estimate on a platform. */
export function dealMargin(buyPrice: number, estimate: MarketEstimate, fees: Record<string, number>, platform = 'Eldorado') {
  const net = estimate.price * (1 - feePercentFor(fees, platform) / 100);
  const profit = Math.round((net - buyPrice) * 100) / 100;
  return { profit, marginPercent: buyPrice > 0 ? (profit / buyPrice) * 100 : 0 };
}
