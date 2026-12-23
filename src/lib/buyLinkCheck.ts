import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { fetchEldoradoOffer, parseEldoradoOfferId } from '@/lib/eldorado';

export type FailedBuyLink = { id: number; title: string; url: string; reason: string };

/**
 * Detects a broken state purely by reading the rendered page content.
 * HTTP status is intentionally ignored — only what the page actually renders matters.
 */
function detectBrokenFromPageRender(html: string): string | null {
  const h = html.toLowerCase();

  // ── Deactivated / hidden ──────────────────────────────────
  if (h.includes('deactivated by the seller'))   return 'Offer deactivated by the seller';
  if (h.includes('offer is deactivated'))         return 'Offer is deactivated';
  if (h.includes('объявление скрыто'))            return 'Listing is hidden (объявление скрыто)';
  if (h.includes('listing has been removed'))     return 'Listing has been removed';
  if (h.includes('listing is unavailable'))       return 'Listing is unavailable';

  // ── Out of stock ──────────────────────────────────────────
  if (h.includes('no items in stock'))            return 'No items in stock';
  if (h.includes('out of stock'))                 return 'Out of stock';
  if (h.includes('sold out'))                     return 'Sold out';
  if (h.includes('нет в наличии'))               return 'Out of stock (нет в наличии)';

  // ── Not found / deleted ───────────────────────────────────
  if (h.includes('lot is not found'))             return 'Lot not found';
  if (h.includes('page not found'))               return 'Page not found';
  if (h.includes('this item is no longer available')) return 'Item no longer available';
  if (h.includes('item not available'))           return 'Item not available';

  // ── Seller banned ─────────────────────────────────────────
  if (h.includes('account has been banned'))      return 'Seller account banned';
  if (h.includes('seller is banned'))             return 'Seller is banned';

  return null; // page renders fine — not broken
}

// Eldorado offers are checked through Eldorado's API (its pages render in the browser).
async function checkEldoradoOffer(
  product: { id: number; title: string },
  url: string,
  offerId: string
): Promise<FailedBuyLink | null> {
  try {
    const { status, result } = await fetchEldoradoOffer(offerId);
    const fail = (reason: string) => ({ id: product.id, title: product.title, url, reason });
    if (status === 404) return fail('Eldorado offer no longer exists');
    if (!result) return null; // temporary API problem or rate limit: not counted as broken
    if (result.offer.offerState !== 'Active') return fail(`Eldorado offer is ${result.offer.offerState}`);
    if (!result.offer.quantity) return fail('Eldorado offer is out of stock');
    return null;
  } catch {
    return null; // timeout / network: not counted as broken
  }
}

async function checkByPageRender(
  product: { id: number; title: string; buyLink?: string }
): Promise<FailedBuyLink | null> {
  const url = product.buyLink!.trim();
  const eldoradoOfferId = parseEldoradoOfferId(url);
  if (eldoradoOfferId) return checkEldoradoOffer(product, url, eldoradoOfferId);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8',
        'Cache-Control': 'no-cache',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Read body regardless of status — for best possible reason message
    const html = await response.text();

    // First check content-based signals (works for both 200 and non-200 pages)
    const contentReason = detectBrokenFromPageRender(html);
    if (contentReason) {
      return { id: product.id, title: product.title, url, reason: contentReason };
    }

    // Then catch HTTP-level failures (4xx / 5xx) that didn't match content patterns
    if (!response.ok) {
      // 429 = rate limited — skip silently, not a broken listing
      if (response.status === 429) return null;

      const statusReason =
        response.status === 404
          ? 'Page not found (404) — listing may have been deleted'
          : response.status === 403
          ? 'Access denied (403) — listing may be restricted'
          : response.status >= 500
          ? `Server error (${response.status}) — source site is down`
          : `HTTP error ${response.status}`;
      return { id: product.id, title: product.title, url, reason: statusReason };
    }

    return null; // page renders fine and HTTP is OK
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      // Timeout — not counted as broken (server may just be slow)
      return null;
    }
    return {
      id: product.id,
      title: product.title,
      url,
      reason: 'Cannot reach the page (network/connection error)',
    };
  }
}


/**
 * Checks every FunPay / Eldorado buy link (optionally one category) and stores the
 * broken flag. Returns the failures and the products that just turned broken.
 */
export async function runBuyLinkCheck(categoryId: number | 'all' = 'all') {
  const snapshot = readData();
  const productsToCheck = snapshot.products.filter(
    (p) =>
      p.buyLink?.trim() &&
      /funpay|eldorado\.gg/i.test(p.buyLink) &&
      (categoryId === 'all' || p.categoryId === categoryId)
  );

  const failures = new Map<number, FailedBuyLink>();
  const checkedIds = new Set<number>();
  for (const product of productsToCheck) {
    const failure = await checkByPageRender(product);
    checkedIds.add(product.id);
    if (failure) failures.set(product.id, failure);
  }

  // Apply the flags to fresh data (the checks above can take a long time).
  const newlyBrokenIds = updateData((fresh) => {
    const turnedBroken: number[] = [];
    for (const prod of fresh.products) {
      if (!checkedIds.has(prod.id)) continue;
      const broken = failures.has(prod.id);
      if (broken && prod.isBuyLinkBroken !== true) turnedBroken.push(prod.id);
      prod.isBuyLinkBroken = broken;
    }
    return turnedBroken;
  });

  for (const id of newlyBrokenIds) {
    const f = failures.get(id)!;
    logActivity('buy-link', `Supplier link broke for "${f.title}": ${f.reason}`, id);
  }

  return { totalChecked: productsToCheck.length, failedLinks: [...failures.values()], newlyBrokenIds };
}
