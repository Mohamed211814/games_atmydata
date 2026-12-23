// Saved supplier searches: stored criteria that the background job re-runs, so new
// listings (or new underpriced listings) raise an alert.

import { getDb, transaction } from '@/lib/db';
import { createAlert } from '@/lib/alerts';
import { logActivity } from '@/lib/activity';
import { getSettings } from '@/lib/settings';
import { scrapeFunPayLots } from '@/lib/funpay';
import { parseEldoradoGameId, searchEldoradoOffers, toExtractorItem } from '@/lib/eldorado';
import { filterListings, listingKey, ListingItem } from '@/lib/listings';
import { buildMarketIndex, dealMargin, estimateResale, MarketIndex } from '@/lib/market';
import { money } from '@/lib/pricing';
import { SavedSearch } from '@/types';

const MAX_ALERTS_PER_RUN = 10;
const SEEN_RETENTION_DAYS = 90;

// ---------- storage ----------

export function listSavedSearches(): SavedSearch[] {
  const rows = getDb().prepare('SELECT id, data FROM saved_searches ORDER BY id').all() as { id: number; data: string }[];
  return rows.map((r) => ({ ...JSON.parse(r.data), id: r.id }));
}

export function getSavedSearch(id: number): SavedSearch | undefined {
  const row = getDb().prepare('SELECT id, data FROM saved_searches WHERE id = ?').get(id) as { id: number; data: string } | undefined;
  return row ? { ...JSON.parse(row.data), id: row.id } : undefined;
}

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());

/** Validates and normalises user input into a SavedSearch (without id). */
export function sanitizeSavedSearch(input: any): Omit<SavedSearch, 'id' | 'createdAt'> {
  const source = input?.source === 'eldorado' ? 'eldorado' : 'funpay';
  const url = str(input?.url);
  if (!url) throw new Error('url is required');
  if (source === 'funpay' && !/^https:\/\/(www\.)?funpay\.com\//.test(url)) throw new Error('Not a FunPay URL');
  if (source === 'eldorado' && !parseEldoradoGameId(url)) throw new Error('Not an Eldorado game URL');
  const compare = str(input?.compareEldoradoGameUrl);
  if (compare && !parseEldoradoGameId(compare)) throw new Error('Comparison URL is not an Eldorado game URL');
  const minMargin = Number(input?.minMarginPercent);
  return {
    name: str(input?.name).slice(0, 120) || 'Saved search',
    source,
    url,
    gameName: str(input?.gameName).slice(0, 120),
    keyword: str(input?.keyword).slice(0, 200),
    excludeKeywords: str(input?.excludeKeywords).slice(0, 500),
    minPrice: str(input?.minPrice),
    maxPrice: str(input?.maxPrice),
    minRating: str(input?.minRating),
    minSales: str(input?.minSales),
    instantOnly: input?.instantOnly === true,
    compareEldoradoGameUrl: compare || undefined,
    minMarginPercent: compare && Number.isFinite(minMargin) ? minMargin : undefined,
    enabled: input?.enabled !== false,
  };
}

export function createSavedSearch(input: any): SavedSearch {
  const clean = sanitizeSavedSearch(input);
  const record = { ...clean, createdAt: new Date().toISOString() };
  const result = getDb().prepare('INSERT INTO saved_searches (data) VALUES (?)').run(JSON.stringify(record));
  const search = { ...record, id: Number(result.lastInsertRowid) };
  logActivity('saved-search', `Saved search "${search.name}" created`);
  return search;
}

export function updateSavedSearch(id: number, patch: Partial<SavedSearch>): SavedSearch | undefined {
  return transaction((db) => {
    const current = getSavedSearch(id);
    if (!current) return undefined;
    const { id: _id, createdAt: _c, ...rest } = { ...current, ...patch };
    const next: SavedSearch = { ...current, ...rest, id };
    const { id: _drop, ...stored } = next;
    db.prepare('UPDATE saved_searches SET data = ? WHERE id = ?').run(JSON.stringify(stored), id);
    return next;
  });
}

/** Forgets seen listings; the next run records a new baseline. */
export function resetBaseline(id: number): void {
  getDb().prepare('DELETE FROM seen_listings WHERE search_id = ?').run(id);
}

export function deleteSavedSearch(id: number): boolean {
  return transaction((db) => {
    db.prepare('DELETE FROM seen_listings WHERE search_id = ?').run(id);
    return db.prepare('DELETE FROM saved_searches WHERE id = ?').run(id).changes > 0;
  });
}

// ---------- running ----------

async function fetchListings(search: SavedSearch): Promise<ListingItem[]> {
  if (search.source === 'funpay') {
    return (await scrapeFunPayLots(search.url)).products;
  }
  const gameId = parseEldoradoGameId(search.url)!;
  const { results } = await searchEldoradoOffers({
    gameId,
    searchQuery: search.keyword || undefined,
    minPrice: search.minPrice ? Number(search.minPrice) : undefined,
    maxPrice: search.maxPrice ? Number(search.maxPrice) : undefined,
    instantOnly: search.instantOnly,
    sortByPrice: true,
    maxResults: 500,
  });
  return results.map(toExtractorItem);
}

/** Eldorado reference listings for one game, cached for the length of a job run. */
export type MarketCache = Map<string, Promise<MarketIndex>>;

export function eldoradoMarketIndex(gameUrl: string, gameName: string, keyword: string, cache?: MarketCache): Promise<MarketIndex> {
  const gameId = parseEldoradoGameId(gameUrl);
  if (!gameId) return Promise.reject(new Error('Invalid Eldorado game URL'));
  const key = `${gameId}|${keyword.toLowerCase()}`;
  const cached = cache?.get(key);
  if (cached) return cached;
  const promise = searchEldoradoOffers({ gameId, searchQuery: keyword || undefined, maxResults: 1000 })
    .then(({ results }) => buildMarketIndex(
      results.map(toExtractorItem).map((o) => ({ title: o.title, price: o.priceSell, link: o.buyLink })),
      gameName,
    ));
  cache?.set(key, promise);
  return promise;
}

type Candidate = { item: ListingItem; key: string; note: string };

export type SavedSearchRunResult = { matched: number; candidates: number; newCount: number; baseline: boolean; summary: string };

export async function runSavedSearch(search: SavedSearch, cache: MarketCache = new Map()): Promise<SavedSearchRunResult> {
  const settings = getSettings();
  try {
    const items = filterListings(await fetchListings(search), search, search.source);

    let candidates: Candidate[];
    if (search.compareEldoradoGameUrl) {
      const index = await eldoradoMarketIndex(search.compareEldoradoGameUrl, search.gameName, search.keyword, cache);
      const minMargin = search.minMarginPercent ?? 30;
      candidates = [];
      for (const item of items) {
        const key = listingKey(item.buyLink);
        if (!key) continue;
        const est = estimateResale(item.title, index);
        if (!est || est.confidence === 'low') continue;
        const { profit, marginPercent } = dealMargin(item.priceSell, est, settings.platformFees);
        if (marginPercent < minMargin) continue;
        candidates.push({ item, key,
          note: `Buy ${money(item.priceSell)} → Eldorado ~${money(est.price)} (${est.comparables} similar, ${est.confidence} confidence): ~${money(profit)} profit, ${Math.round(marginPercent)}% margin` });
      }
    } else {
      candidates = items.flatMap((item) => {
        const key = listingKey(item.buyLink);
        return key ? [{ item, key, note: `${money(item.priceSell)} · seller ${item.seller || 'unknown'} (${item.rating || '?'}★, ${item.sales || 0} reviews)` }] : [];
      });
    }

    const db = getDb();
    const isBaseline = !(db.prepare('SELECT 1 FROM seen_listings WHERE search_id = ? LIMIT 1').get(search.id));
    const seen = new Set((db.prepare('SELECT listing_key FROM seen_listings WHERE search_id = ?').all(search.id) as { listing_key: string }[]).map((r) => r.listing_key));
    const fresh = candidates.filter((c) => !seen.has(c.key));
    const now = new Date().toISOString();

    transaction((tx) => {
      const insert = tx.prepare('INSERT OR IGNORE INTO seen_listings (search_id, listing_key, first_seen) VALUES (?, ?, ?)');
      for (const c of fresh) insert.run(search.id, c.key, now);
      const cutoff = new Date(Date.now() - SEEN_RETENTION_DAYS * 86400000).toISOString();
      tx.prepare('DELETE FROM seen_listings WHERE search_id = ? AND first_seen < ?').run(search.id, cutoff);
    });

    // The first run records what is already listed; only listings after that alert.
    if (!isBaseline && fresh.length > 0) {
      const kind = search.compareEldoradoGameUrl ? 'Deal' : 'New listing';
      const ranked = search.compareEldoradoGameUrl ? fresh : [...fresh].sort((a, b) => a.item.priceSell - b.item.priceSell);
      for (const c of ranked.slice(0, MAX_ALERTS_PER_RUN)) {
        createAlert({ kind: 'deal', link: c.item.buyLink, title: `${kind} · ${search.name}: ${c.item.title.slice(0, 140)}`, message: c.note });
      }
      if (ranked.length > MAX_ALERTS_PER_RUN) {
        createAlert({ kind: 'info', link: null, title: `${search.name}: ${ranked.length - MAX_ALERTS_PER_RUN} more new matches`,
          message: `Only the first ${MAX_ALERTS_PER_RUN} matches of this run raised alerts. Open the extractor to see the rest.` });
      }
    }

    const summary = isBaseline
      ? `Baseline recorded: ${candidates.length} current matches (alerts start from the next run)`
      : `${items.length} listings matched filters, ${candidates.length} candidates, ${fresh.length} new`;
    updateSavedSearch(search.id, { lastRunAt: now, lastSummary: summary, lastOk: true });
    return { matched: items.length, candidates: candidates.length, newCount: isBaseline ? 0 : fresh.length, baseline: isBaseline, summary };
  } catch (err: any) {
    const summary = `Failed: ${err?.message || err}`;
    updateSavedSearch(search.id, { lastRunAt: new Date().toISOString(), lastSummary: summary, lastOk: false });
    throw new Error(`${search.name}: ${err?.message || err}`);
  }
}

/** Runs every enabled saved search; returns a one-line summary. */
export async function runAllSavedSearches(): Promise<string> {
  const searches = listSavedSearches().filter((s) => s.enabled);
  if (searches.length === 0) return 'No enabled saved searches';
  const cache: MarketCache = new Map();
  let newTotal = 0;
  const errors: string[] = [];
  for (const s of searches) {
    try {
      newTotal += (await runSavedSearch(s, cache)).newCount;
    } catch (err: any) {
      errors.push(err.message);
    }
  }
  const summary = `${searches.length} searches run, ${newTotal} new matches`;
  if (errors.length) throw new Error(`${summary}; ${errors.length} failed: ${errors.join('; ')}`);
  return summary;
}
