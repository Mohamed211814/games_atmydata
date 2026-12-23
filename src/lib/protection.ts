import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { createAlert } from '@/lib/alerts';
import { getSettings } from '@/lib/settings';
import { canPauseViaApi, pauseOffer } from '@/lib/platformActions';
import { PlatformSell } from '@/types';

export type PauseResult = { platform: string; offerId?: string; ok: boolean; message: string };

const isLive = (row: PlatformSell) => row.isSell === true;

/** Live selling rows of a product, excluding the supplier's own FunPay row. */
export function liveListings(rows: PlatformSell[] | null | undefined): PlatformSell[] {
  return (rows || []).filter((r) => isLive(r) && r.platform.toLowerCase() !== 'funpay');
}

/**
 * Pauses every live listing of a product that can be paused through an API
 * (G2G, U7Pay) and marks those rows as not selling. Other platforms are
 * reported back so they can be paused by hand.
 */
export async function pauseProductListings(productId: number, reason: string): Promise<PauseResult[]> {
  const product = readData().products.find((p) => p.id === productId);
  if (!product) return [];
  const results: PauseResult[] = [];

  for (const row of liveListings(product.platformSellList)) {
    if (!canPauseViaApi(row.platform) || !row.offerId) {
      results.push({ platform: row.platform, offerId: row.offerId, ok: false, message: 'Pause it on the site (no API pause)' });
      continue;
    }
    const r = await pauseOffer(row.platform, row.offerId);
    results.push({ platform: row.platform, offerId: row.offerId, ...r });
  }

  const paused = results.filter((r) => r.ok).map((r) => r.platform.toLowerCase());
  if (paused.length) {
    updateData((fresh) => {
      const p = fresh.products.find((fp) => fp.id === productId);
      if (!p) return;
      p.platformSellList = (p.platformSellList || []).map((row) =>
        paused.includes(row.platform.toLowerCase()) ? { ...row, isSell: false, countSell: 0 } : row
      );
    });
  }
  for (const r of results) {
    logActivity('listing', `${r.ok ? 'Paused' : 'Could not pause'} ${r.platform} listing of "${product.title}" (${reason}): ${r.message}`, productId);
  }
  return results;
}

/**
 * Called when supplier links turn broken: alerts about live listings that can no
 * longer be delivered and, if enabled in settings, pauses them automatically.
 */
export async function handleSupplierLoss(
  newlyBrokenIds: number[],
  failures: { id: number; title: string; url: string; reason: string }[]
): Promise<void> {
  if (newlyBrokenIds.length === 0) return;
  const settings = getSettings();
  const products = readData().products;

  for (const id of newlyBrokenIds) {
    const product = products.find((p) => p.id === id);
    if (!product) continue;
    const reason = failures.find((f) => f.id === id)?.reason || 'supplier listing unavailable';
    const live = liveListings(product.platformSellList);

    if (live.length === 0) {
      createAlert({ kind: 'supplier_lost', productId: id, link: product.buyLink || null,
        title: `Supplier gone: ${product.title}`,
        message: `${reason}. No live listings of yours are affected.` });
      continue;
    }

    if (settings.autoPauseOnSupplierLoss) {
      const results = await pauseProductListings(id, 'supplier listing gone');
      const done = results.filter((r) => r.ok).map((r) => r.platform);
      const manual = results.filter((r) => !r.ok).map((r) => `${r.platform} (${r.message})`);
      createAlert({ kind: 'supplier_lost', productId: id, link: product.buyLink || null,
        title: `Supplier gone: ${product.title}`,
        message: `${reason}. ${done.length ? `Paused automatically on ${done.join(', ')}. ` : ''}${manual.length ? `Pause by hand: ${manual.join('; ')}.` : ''}` });
    } else {
      createAlert({ kind: 'supplier_lost', productId: id, link: product.buyLink || null,
        title: `Supplier gone: ${product.title}`,
        message: `${reason}. Still listed on ${live.map((r) => r.platform).join(', ')} — pause these before someone buys an account you cannot deliver.` });
    }
  }
}
