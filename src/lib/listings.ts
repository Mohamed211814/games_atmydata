// Pure helpers for supplier listings (FunPay / Eldorado), shared by the extractor
// page and the background saved-search job.

export type SupplierSource = 'funpay' | 'eldorado';

/** Normalised listing as returned by the /scrape routes. */
export type ListingItem = {
  id: string | number;
  title: string;
  description?: string;
  priceSell: number; // the supplier's price (your buy price)
  categoryName?: string;
  count?: number;
  buyLink: string;
  sales?: string;
  rating?: string;
  seller?: string;
  region?: string;
  instant?: boolean;
  rawDetails?: string;
};

export type ListingCriteria = {
  keyword?: string;
  excludeKeywords?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
  minRating?: string | number;
  minSales?: string | number;
  instantOnly?: boolean;
};

/** Identifies a supplier listing across sources, from its buy link. */
export function listingKey(url?: string | null): string | null {
  if (!url) return null;
  const eld = url.match(/eldorado\.gg\/[^?#]*\/oa\/([0-9a-f-]{36})/i);
  if (eld) return `eldorado:${eld[1].toLowerCase()}`;
  if (/funpay/i.test(url)) {
    const fp = url.match(/id=(\d+)/) || url.match(/lots\/(\d+)/);
    if (fp) return `funpay:${fp[1]}`;
  }
  return null;
}

// FunPay lot pages mix in keys, top-ups and currency, so those words are always
// excluded there. Eldorado's API returns accounts only (and account titles there
// often mention primogems/crystals), so only rentals are excluded by default.
const BUILT_IN_EXCLUDES: Record<SupplierSource, string[]> = {
  funpay: ['key', 'top-up', 'top up', 'coin', 'bundle', 'crystal', 'primogem', 'currency', 'topup', 'crystals', 'rent', 'rental', 'renting', 'аренд'],
  eldorado: ['rent', 'rental', 'renting'],
};

const toNum = (v: unknown) => (v === undefined || v === null || String(v).trim() === '' ? NaN : Number(v));

/** Applies the extractor filters and removes duplicate titles. */
export function filterListings(items: ListingItem[], criteria: ListingCriteria, source: SupplierSource): ListingItem[] {
  const include = (criteria.keyword || '').trim().toLowerCase();
  const excludes = [
    ...(criteria.excludeKeywords || '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean),
    ...BUILT_IN_EXCLUDES[source],
  ];
  const minPrice = toNum(criteria.minPrice), maxPrice = toNum(criteria.maxPrice);
  const minRating = toNum(criteria.minRating), minSales = toNum(criteria.minSales);

  const seen = new Set<string>();
  return items.filter((p) => {
    const title = (p.title || '').trim();
    const titleLower = title.toLowerCase();
    const catLower = (p.categoryName || '').toLowerCase();
    if (title.length < 5) return false;
    if (include && !titleLower.includes(include) && !catLower.includes(include)) return false;
    const price = Number(p.priceSell);
    if (!(price > 0)) return false;
    if (!isNaN(minPrice) && !(price > minPrice)) return false;
    if (!isNaN(maxPrice) && !(price < maxPrice)) return false;
    if (excludes.some((kw) => titleLower.includes(kw) || catLower.includes(kw))) return false;
    if (!isNaN(minRating) && parseFloat(p.rating || '5') < minRating) return false;
    if (!isNaN(minSales) && parseInt(p.sales || '0', 10) < minSales) return false;
    if (criteria.instantOnly && p.instant !== true) return false;
    if (seen.has(title)) return false;
    seen.add(title);
    return true;
  });
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Finds the Eldorado game matching a FunPay game name (exact, then partial). */
export function matchGameByName<T extends { name: string }>(name: string, games: T[]): T | undefined {
  const n = normName(name);
  if (!n) return undefined;
  return games.find((g) => normName(g.name) === n)
    || games.find((g) => normName(g.name).startsWith(n) || n.startsWith(normName(g.name)));
}
