import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { fetchEldoradoOffer, parseEldoradoOfferId } from '@/lib/eldorado';

// Eldorado pages are rendered in the browser, so their HTML says nothing about
// stock. Ask Eldorado's API about the offer instead.
async function checkEldoradoStock(offerId: string): Promise<{ stock: number | null; brokenReason: string; status: number }> {
  const { status, result } = await fetchEldoradoOffer(offerId);
  if (status === 404) return { stock: 0, brokenReason: 'Eldorado offer no longer exists', status };
  if (!result) return { stock: null, brokenReason: `Eldorado API returned HTTP ${status}`, status };
  const { offerState, quantity } = result.offer;
  if (offerState !== 'Active') return { stock: 0, brokenReason: `Eldorado offer is ${offerState}`, status };
  if (!quantity) return { stock: 0, brokenReason: 'Eldorado offer is out of stock', status };
  return { stock: quantity, brokenReason: '', status };
}

function getUnavailableReasonFromHtml(html: string) {
  const htmlLower = html.toLowerCase();

  if (htmlLower.includes('deactivated by the seller') || htmlLower.includes('offer is deactivated')) {
    return 'Offer is deactivated';
  }
  if (htmlLower.includes('lot is not found') || htmlLower.includes('not found')) {
    return 'Source listing was not found';
  }
  if (htmlLower.includes('no items in stock') || htmlLower.includes('out of stock') || htmlLower.includes('sold out')) {
    return 'Source listing is out of stock';
  }
  if (htmlLower.includes('Ð¾Ð±ÑŠÑÐ²Ð»ÐµÐ½Ð¸Ðµ ÑÐºÑ€Ñ‹Ñ‚Ð¾') || htmlLower.includes('Ð½ÐµÑ‚ Ð² Ð½Ð°Ð»Ð¸Ñ‡Ð¸Ð¸')) {
    return 'Source listing is unavailable';
  }

  return '';
}

function parseStockFromHtml(html: string): number {
  const htmlLower = html.toLowerCase();

  // 1. Check offline/deactivated indicators
  if (
    htmlLower.includes('deactivated by the seller') ||
    htmlLower.includes('offer is deactivated') ||
    htmlLower.includes('no items in stock') ||
    htmlLower.includes('out of stock') ||
    htmlLower.includes('sold out') ||
    htmlLower.includes('lot is not found') ||
    htmlLower.includes('объявление скрыто') ||
    htmlLower.includes('нет в наличии')
  ) {
    return 0;
  }

  // 2. Try to find input amount max attribute (standard on FunPay details pages)
  // E.g., name="amount" ... max="15"
  const inputMaxMatch = html.match(/name="amount"[^>]*max="(\d+)"/i) ||
    html.match(/max="(\d+)"[^>]*name="amount"/i) ||
    html.match(/name="quantity"[^>]*max="(\d+)"/i) ||
    html.match(/max="(\d+)"[^>]*name="quantity"/i);
  if (inputMaxMatch) {
    const stock = parseInt(inputMaxMatch[1], 10);
    if (!isNaN(stock)) return stock;
  }

  // 3. Try to find standard "Available: X" or "In stock: X" text patterns
  const availableMatch = html.match(/available\s*:\s*(\d+)/i) ||
    html.match(/available\s*<\/span>\s*(\d+)/i) ||
    html.match(/в наличии\s*:\s*(\d+)/i) ||
    html.match(/в наличии\s*<\/span>\s*(\d+)/i) ||
    html.match(/left in stock\s*:\s*(\d+)/i) ||
    html.match(/stock\s*:\s*(\d+)/i);
  if (availableMatch) {
    const stock = parseInt(availableMatch[1], 10);
    if (!isNaN(stock)) return stock;
  }

  // 4. Default: If page loaded and no offline tags found, assume it is active (at least 1)
  return 1;
}

/** Re-reads supplier stock for every published product with a buy link. */
export async function runStockSync() {
  {
    console.log('[Stock Sync] Starting stock synchronization process...');
    const data = readData();
    const products = data.products || [];

    // Filter products with a valid buyLink
    const productsToSync = products.filter(p => p.isPublished !== false && p.buyLink && p.buyLink.trim() !== '');

    if (productsToSync.length === 0) {
      console.log('[Stock Sync] No products found with a valid Buy Link/Source URL.');
      return {
        success: true,
        message: 'No products to sync.',
        totalChecked: 0,
        totalUpdated: 0,
        totalMarkedBroken: 0,
        updates: [] as Array<{ id: number; title: string; oldStock: number; newStock: number }>,
        removedLinks: [] as Array<{ id: number; title: string; url: string; reason: string; status?: number }>,
      };
    }

    let totalUpdated = 0;
    let totalMarkedBroken = 0;
    const updatesList: Array<{ id: number; title: string; oldStock: number; newStock: number }> = [];
    const removedLinks: Array<{ id: number; title: string; url: string; reason: string; status?: number }> = [];

    for (let i = 0; i < productsToSync.length; i++) {
      const p = productsToSync[i];
      const oldStock = p.count !== undefined ? p.count : 0;
      const url = p.buyLink!.trim();

      // Sequential delay to prevent rate limits
      if (i > 0) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      console.log(`[Stock Sync] [${i + 1}/${productsToSync.length}] Fetching link: ${url}`);

      const eldoradoOfferId = parseEldoradoOfferId(url);
      if (eldoradoOfferId) {
        try {
          const { stock, brokenReason, status } = await checkEldoradoStock(eldoradoOfferId);
          if (brokenReason) {
            removedLinks.push({ id: p.id, title: p.title, url, reason: brokenReason, status });
          }
          // stock === null means a temporary API problem: keep the old count.
          if (stock !== null && stock !== oldStock) {
            const prodIdx = data.products.findIndex(dbP => dbP.id === p.id);
            if (prodIdx !== -1) {
              data.products[prodIdx].count = stock;
              updatesList.push({ id: p.id, title: p.title, oldStock, newStock: stock });
              totalUpdated++;
            }
          }
        } catch (err: unknown) {
          console.error(`[Stock Sync] Eldorado check failed for "${p.title}":`, err instanceof Error ? err.message : err);
        }
        continue;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        let newStock = 0;
        let buyLinkIsBroken = false;
        if (response.status === 404) {
          buyLinkIsBroken = true;
          newStock = 0;
          removedLinks.push({
            id: p.id,
            title: p.title,
            url,
            reason: 'Source listing returned 404',
            status: response.status
          });
          console.log(`[Stock Sync] Source page returned 404 (Offline). Setting stock to 0 for "${p.title}"`);
        } else if (response.ok) {
          const html = await response.text();
          const unavailableReason = getUnavailableReasonFromHtml(html);
          if (unavailableReason) {
            buyLinkIsBroken = true;
            removedLinks.push({
              id: p.id,
              title: p.title,
              url,
              reason: unavailableReason,
              status: response.status
            });
          }
          newStock = parseStockFromHtml(html);
        } else {
          buyLinkIsBroken = true;
          // If other error, keep old stock to avoid accidental zeroing on temporary server errors
          newStock = oldStock;
          removedLinks.push({
            id: p.id,
            title: p.title,
            url,
            reason: `Source returned HTTP ${response.status}`,
            status: response.status
          });
          console.warn(`[Stock Sync] Connection returned status ${response.status} for "${p.title}". Keeping stock unchanged.`);
        }

        // If stock value changed, update only the count — platform sell status is managed manually
        if (newStock !== oldStock) {
          const prodIdx = data.products.findIndex(dbP => dbP.id === p.id);
          if (prodIdx !== -1) {
            data.products[prodIdx].count = newStock;

            console.log(`[Stock Sync] Product "${p.title}" count updated: ${oldStock} -> ${newStock}`);
            updatesList.push({
              id: p.id,
              title: p.title,
              oldStock,
              newStock
            });
            totalUpdated++;
          }
        }
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        console.error(`[Stock Sync] Failed to check stock for product "${p.title}" at URL "${url}":`, err instanceof Error ? err.message : err);
      }
    }

    if (totalUpdated > 0 || totalMarkedBroken > 0) {
      // The checks above can take minutes; apply only the stock counts to fresh data
      // so edits made in the meantime are kept.
      updateData((fresh) => {
        for (const u of updatesList) {
          const prod = fresh.products.find((fp) => fp.id === u.id);
          if (prod) prod.count = u.newStock;
        }
      });
      for (const u of updatesList) {
        logActivity('stock', `Stock of "${u.title}" changed ${u.oldStock} → ${u.newStock} (supplier stock sync)`, u.id);
      }
      console.log(`[Stock Sync] Saved updates to database. Total updated products: ${totalUpdated}`);
    } else {
      console.log('[Stock Sync] Sync finished. No changes to database.');
    }

    return {
      success: true,
      totalChecked: productsToSync.length,
      totalUpdated,
      totalMarkedBroken,
      updates: updatesList,
      removedLinks
    };
  }
}
