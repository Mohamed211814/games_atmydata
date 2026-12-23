// FunPay lot-page scraper, shared by /api/funpay-extractor/scrape and the
// saved-search background job.

export class FunPayError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export function isFunPayUrl(url: string): boolean {
  return url.startsWith('https://funpay.com') || url.startsWith('https://www.funpay.com');
}

const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Fetches one FunPay lots page and returns its listings. */
export async function scrapeFunPayLots(url: string) {
  if (!isFunPayUrl(url)) throw new FunPayError('Only funpay.com scraping is allowed', 400);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new FunPayError('Connection to FunPay failed or timed out');
  }
  if (!response.ok) {
    throw new FunPayError(`Failed to fetch marketplace listings. Status: ${response.status}`, response.status);
  }

  const html = await response.text();
  const products: any[] = [];
  const regex = /<a[^>]*href="https:\/\/funpay\.com\/en\/lots\/offer\?id=(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
  const pageTitleMatch = html.match(/<h1>([\s\S]*?)<\/h1>/);
  const parsedCategoryName = pageTitleMatch ? pageTitleMatch[1].replace(/<[^>]+>/g, '').trim() : 'FunPay';

  let match;
  while ((match = regex.exec(html)) !== null) {
    const id = match[1];
    const innerHtml = match[2];

    const titleMatch = innerHtml.match(/<div class="tc-desc-text">([\s\S]*?)<\/div>/);
    if (!titleMatch) continue;
    const title = titleMatch[1].replace(/<[^>]+>/g, '').trim();

    let price = 0;
    const priceMatch =
      innerHtml.match(/class="tc-price"[^>]*data-s="([\d.]+)"/) ||
      innerHtml.match(/class="tc-price"[\s\S]*?>\s*<div>\s*([\d.]+)/);
    if (priceMatch) price = parseFloat(priceMatch[1]) || 0;

    const userMatch = innerHtml.match(/<div class="media-user-name">([\s\S]*?)<\/div>/);
    const seller = userMatch ? userMatch[1].replace(/<[^>]+>/g, '').trim() : 'unknown';

    let rating = '4.8';
    const starsMatch = innerHtml.match(/rating-stars rating-(\d+)/);
    if (starsMatch) rating = starsMatch[1] + '.0';

    let sales = '0';
    const reviewsMatch = innerHtml.match(/class="rating-mini-count">(\d+)<\/span>/);
    if (reviewsMatch) sales = reviewsMatch[1];

    let region = 'unknown';
    const sideMatch = innerHtml.match(/<div class="tc-side hidden-xs">([\s\S]*?)<\/div>/);
    if (sideMatch) region = sideMatch[1].replace(/<[^>]+>/g, '').trim();

    const productUrl = `https://funpay.com/en/lots/offer?id=${id}`;
    const isInstant = match[0].includes('data-auto="1"') || innerHtml.includes('auto-dlv-icon');

    products.push({
      id: Number(id) || (Date.now() + Math.random()),
      title: decode(title),
      description: `Imported from FunPay live listing: ${region !== 'unknown' ? region : ''}`,
      priceSell: price,
      priceBuy: price * 0.75,
      categoryId: 9999,
      categoryName: parsedCategoryName,
      count: 99,
      platformSellList: [{ platform: 'FunPay', link: productUrl, isSell: true, countSell: 99, priceSell: price }],
      buyLink: productUrl,
      sales,
      rating,
      seller: decode(seller),
      region,
      instant: isInstant,
    });
  }
  return { products, categoryName: parsedCategoryName };
}
