// Eldorado.gg public marketplace API (the same JSON API the eldorado.gg website uses).
// Listings: GET /api/flexibleOffers?gameId=..&category=Account&pageIndex=..&pageSize<=50
// One offer: GET /api/flexibleOffers/{offerId}  (404 when the offer no longer exists)

export const ELDORADO_BASE = 'https://www.eldorado.gg';
const API = `${ELDORADO_BASE}/api`;
const MAX_PAGE_SIZE = 50;

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

type EldoradoAttribute = {
  name: string;
  value?: number | string | null;
  values?: { name: string }[];
};

export type EldoradoOffer = {
  id: string;
  offerTitle: string;
  description?: string | null;
  gameId: string;
  gameSeoAlias: string;
  gameCategoryTitle?: string;
  quantity: number;
  offerState: string;
  guaranteedDeliveryTime?: string;
  pricePerUnitInUSD?: { amount: number };
  tradeEnvironmentValues?: { name: string; value: string }[];
  attributes?: EldoradoAttribute[];
};

export type EldoradoResult = {
  offer: EldoradoOffer;
  user?: { username?: string; isVerifiedSeller?: boolean };
  userOrderInfo?: { ratingCount?: number; reviewScore?: number };
};

async function getJson(url: string, timeoutMs = 15000): Promise<{ status: number; body: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal, cache: 'no-store' });
    const text = await res.text();
    let body: unknown = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    return { status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

/** Offer UUID from an eldorado.gg offer link such as /genshin-impact-accounts/oa/<uuid>. */
export function parseEldoradoOfferId(url?: string | null): string | null {
  if (!url || !/eldorado\.gg/i.test(url)) return null;
  const m = url.match(/\/oa\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return m ? m[1].toLowerCase() : null;
}

/** Game id from an eldorado.gg category link such as /genshin-impact-accounts/a/39-0-0. */
export function parseEldoradoGameId(url: string): string | null {
  const m = url.match(/eldorado\.gg\/[^/?#]+\/a\/(\d+)/i);
  return m ? m[1] : null;
}

export function eldoradoOfferUrl(offer: EldoradoOffer): string {
  return `${ELDORADO_BASE}/${offer.gameSeoAlias}/oa/${offer.id}`;
}

/** Account-category games listed on the eldorado.gg homepage. */
export async function fetchEldoradoGames(): Promise<{ name: string; slug: string; gameId: string; url: string }[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let html: string;
  try {
    const res = await fetch(`${ELDORADO_BASE}/`, {
      headers: { ...HEADERS, Accept: 'text/html' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Eldorado homepage returned HTTP ${res.status}`);
    html = await res.text();
  } finally {
    clearTimeout(timer);
  }

  const games = new Map<string, { name: string; slug: string; gameId: string; url: string }>();
  const re = /<a[^>]*href="\/([a-z0-9-]+)\/a\/(\d+)([^"]*)"[^>]*>\s*([^<]+?)\s*</gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const [, slug, gameId, suffix, rawName] = m;
    if (games.has(gameId)) continue;
    const name = rawName.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").trim();
    if (!name) continue;
    games.set(gameId, { name, slug, gameId, url: `${ELDORADO_BASE}/${slug}/a/${gameId}${suffix}` });
  }
  return [...games.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export type EldoradoSearch = {
  gameId: string;
  searchQuery?: string;
  minPrice?: number;
  maxPrice?: number;
  instantOnly?: boolean;
  sortByPrice?: boolean;
  maxResults?: number;
};

/** Account offers for one game, fetched page by page (the API caps a page at 50). */
export async function searchEldoradoOffers(search: EldoradoSearch): Promise<{ results: EldoradoResult[]; total: number }> {
  const maxResults = Math.min(Math.max(search.maxResults ?? 500, MAX_PAGE_SIZE), 1000);

  const fetchPage = async (page: number) => {
    const params = new URLSearchParams({
      gameId: search.gameId,
      category: 'Account',
      pageIndex: String(page),
      pageSize: String(MAX_PAGE_SIZE),
    });
    if (search.searchQuery) params.set('searchQuery', search.searchQuery);
    if (search.minPrice !== undefined && !isNaN(search.minPrice)) params.set('lowestPrice', String(search.minPrice));
    if (search.maxPrice !== undefined && !isNaN(search.maxPrice)) params.set('highestPrice', String(search.maxPrice));
    if (search.instantOnly) params.set('deliveryTime', 'Instant');
    if (search.sortByPrice) {
      params.set('offerSortingCriterion', 'Price');
      params.set('isAscending', 'true');
    }

    const { status, body } = await getJson(`${API}/flexibleOffers?${params.toString()}`);
    if (status !== 200 || !body || typeof body !== 'object') return null;
    return body as { results?: EldoradoResult[]; totalPages?: number; recordCount?: number };
  };

  const first = await fetchPage(1);
  if (!first) throw new Error('Eldorado API request failed');
  const results: EldoradoResult[] = [...(first.results ?? [])];
  const total = first.recordCount ?? results.length;

  // Fetch the remaining pages in parallel, a few at a time, to stay polite.
  const lastPage = Math.min(first.totalPages ?? 1, Math.ceil(maxResults / MAX_PAGE_SIZE));
  const pages = Array.from({ length: Math.max(0, lastPage - 1) }, (_, i) => i + 2);
  for (let i = 0; i < pages.length; i += 4) {
    const batch = await Promise.all(pages.slice(i, i + 4).map((p) => fetchPage(p).catch(() => null)));
    for (const data of batch) results.push(...(data?.results ?? []));
  }

  // Pages can overlap if listings shift while paging; keep each offer once.
  const seen = new Set<string>();
  const unique = results.filter((r) => (seen.has(r.offer.id) ? false : (seen.add(r.offer.id), true)));
  return { results: unique.slice(0, maxResults), total };
}

/** Current state of one offer, or null when Eldorado reports it as not found. */
export async function fetchEldoradoOffer(offerId: string): Promise<{ status: number; result: EldoradoResult | null }> {
  const { status, body } = await getJson(`${API}/flexibleOffers/${encodeURIComponent(offerId)}`, 12000);
  if (status === 200 && body && typeof body === 'object' && 'offer' in body) {
    return { status, result: body as EldoradoResult };
  }
  return { status, result: null };
}

function attributeText(attr: EldoradoAttribute): string {
  if (attr.values && attr.values.length > 0) return attr.values.map((v) => v.name).join(', ');
  return attr.value === null || attr.value === undefined ? '' : String(attr.value);
}

/** Plain-text listing details for the AI listing generator. */
export function eldoradoRawDetails(result: EldoradoResult): string {
  const o = result.offer;
  const lines: string[] = [`Listing Title: ${o.offerTitle}`];
  const region = (o.tradeEnvironmentValues || []).map((t) => `${t.name}: ${t.value}`).join(', ');
  if (region) lines.push(region);
  if (o.description) lines.push('', 'Description:', o.description.trim());
  const specs = (o.attributes || [])
    .map((a) => ({ name: a.name, text: attributeText(a) }))
    .filter((a) => a.text);
  if (specs.length > 0) {
    lines.push('', 'Specifications:');
    const seen = new Set<string>();
    for (const s of specs) {
      const line = `- ${s.name}: ${s.text}`;
      if (!seen.has(line)) { seen.add(line); lines.push(line); }
    }
  }
  return lines.join('\n').trim();
}

/** Offer mapped to the shape the extractor page uses for every source. */
export function toExtractorItem(result: EldoradoResult) {
  const o = result.offer;
  const price = o.pricePerUnitInUSD?.amount ?? 0;
  const link = eldoradoOfferUrl(o);
  const score = result.userOrderInfo?.reviewScore; // percent positive, e.g. 99.8
  const rating = typeof score === 'number' ? (score / 20).toFixed(1) : '0.0';
  const region = (o.tradeEnvironmentValues || []).map((t) => t.value).filter(Boolean).join(' / ') || 'unknown';

  return {
    id: o.id,
    title: o.offerTitle.trim(),
    description: `Imported from Eldorado live listing${region !== 'unknown' ? `: ${region}` : ''}`,
    priceSell: price,
    priceBuy: price,
    categoryName: o.gameCategoryTitle || 'Accounts',
    count: o.quantity,
    buyLink: link,
    sales: String(result.userOrderInfo?.ratingCount ?? 0),
    rating,
    seller: result.user?.username || 'unknown',
    region,
    instant: (o.guaranteedDeliveryTime || '').toLowerCase() === 'instant',
    rawDetails: eldoradoRawDetails(result),
  };
}
