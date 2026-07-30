import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 });
    }

    if (!url.startsWith('https://funpay.com') && !url.startsWith('https://www.funpay.com')) {
      return NextResponse.json({ error: 'Only funpay.com scraping is allowed' }, { status: 400 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      console.log(`[FunPay Scraper] Fetching listings from: ${url}`);
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json(
          { error: `Failed to fetch marketplace listings. Status: ${response.status}` },
          { status: response.status }
        );
      }

      const html = await response.text();
      const products: any[] = [];

      // Regex to match tc-item links in the listings page
      const regex = /<a[^>]*href="https:\/\/funpay\.com\/en\/lots\/offer\?id=(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
      let match;

      // Extract game name/category context from page heading
      const pageTitleMatch = html.match(/<h1>([\s\S]*?)<\/h1>/);
      const parsedCategoryName = pageTitleMatch ? pageTitleMatch[1].replace(/<[^>]+>/g, '').trim() : 'FunPay';

      while ((match = regex.exec(html)) !== null) {
        const id = match[1];
        const innerHtml = match[2];

        // 1. Title
        const titleMatch = innerHtml.match(/<div class="tc-desc-text">([\s\S]*?)<\/div>/);
        if (!titleMatch) continue;
        const title = titleMatch[1].replace(/<[^>]+>/g, '').trim();

        // 2. Price
        let price = 0;
        const priceMatch =
          innerHtml.match(/class="tc-price"[^>]*data-s="([\d.]+)"/) ||
          innerHtml.match(/class="tc-price"[\s\S]*?>\s*<div>\s*([\d.]+)/);
        if (priceMatch) {
          price = parseFloat(priceMatch[1]) || 0;
        }

        // 3. Seller Name
        const userMatch = innerHtml.match(/<div class="media-user-name">([\s\S]*?)<\/div>/);
        const seller = userMatch ? userMatch[1].replace(/<[^>]+>/g, '').trim() : 'unknown';

        // 4. Rating and reviews
        let rating = '4.8';
        const starsMatch = innerHtml.match(/rating-stars rating-(\d+)/);
        if (starsMatch) {
          rating = starsMatch[1] + '.0';
        }

        let sales = '0';
        const reviewsMatch = innerHtml.match(/class="rating-mini-count">(\d+)<\/span>/);
        if (reviewsMatch) {
          sales = reviewsMatch[1];
        }

        // 5. Server/Region
        let region = 'unknown';
        const sideMatch = innerHtml.match(/<div class="tc-side hidden-xs">([\s\S]*?)<\/div>/);
        if (sideMatch) {
          region = sideMatch[1].replace(/<[^>]+>/g, '').trim();
        }

        const productUrl = `https://funpay.com/en/lots/offer?id=${id}`;
        const isInstant = match[0].includes('data-auto="1"') || innerHtml.includes('auto-dlv-icon');

        products.push({
          id: Number(id) || (Date.now() + Math.random()),
          title: title.replace(/&#x27;/g, "'").replace(/&amp;/g, '&'),
          description: `Imported from FunPay live listing: ${region !== 'unknown' ? region : ''}`,
          priceSell: price,
          priceBuy: price * 0.75, // mock buying price
          categoryId: 9999,
          categoryName: parsedCategoryName,
          count: 99,
          platformSellList: [
            {
              platform: 'FunPay',
              link: productUrl,
              isSell: true,
              countSell: 99,
              priceSell: price,
            }
          ],
          buyLink: productUrl,
          sales,
          rating,
          seller,
          region,
          instant: isInstant,
        });
      }

      return NextResponse.json({ products });
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error(`FunPay Scraper connection error:`, err.message || err);
      return NextResponse.json({ error: 'Connection to FunPay failed or timed out' }, { status: 502 });
    }
  } catch (globalErr: any) {
    console.error('FunPay scrape global error:', globalErr);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
