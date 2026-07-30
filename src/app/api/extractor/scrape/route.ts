import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let url = searchParams.get('url') || 'https://www.itemku.com/en';

    // Normalize URL: target English version category page to retrieve USD pricing directly and prevent geo-redirects
    if (url.includes('/g/') && !url.includes('/en/g/')) {
      url = url.replace('/g/', '/en/g/');
    }
    if (url.endsWith('/account')) {
      url = url.substring(0, url.length - 8) + 'akun';
    }

    if (!url.startsWith('https://www.itemku.com') && !url.startsWith('https://itemku.com')) {
      return NextResponse.json({ error: 'Only itemku.com scraping is allowed' }, { status: 400 });
    }

    // Fetch the target URL from Itemku directly
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      console.log(`Scraper fetching target: ${url}`);
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json({ error: `Failed to fetch marketplace. Status: ${response.status}` }, { status: response.status });
      }

      const html = await response.text();
      const products: any[] = [];

      // 1. Try to extract from __NEXT_DATA__ script tag first (high-fidelity JSON)
      const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
      let parsedFromNextData = false;

      if (nextDataMatch) {
        try {
          const nextData = JSON.parse(nextDataMatch[1]);
          const rawProducts = nextData.props?.pageProps?.products || [];
          const exchangeRateObj = nextData.props?.pageProps?.exchangeRate;
          const exchangeRate = (exchangeRateObj && exchangeRateObj.exchange_rate) ? parseFloat(exchangeRateObj.exchange_rate) : 1;

          if (rawProducts.length > 0) {
            rawProducts.forEach((p: any) => {
              if (!p || typeof p !== 'object') return;

              // Parse seller name
              const seller = p.shop_name || 'unknown';

              // Convert price to USD if it is in IDR (exchange_rate > 1)
              let price = p.price || p.seller_price || 0;
              if (exchangeRate > 1) {
                price = price / exchangeRate;
              } else if (p.converted_price_after_discount) {
                const match = p.converted_price_after_discount.match(/USD\s*([\d.]+)/i);
                if (match) {
                  price = parseFloat(match[1]);
                }
              }

              // Format price to 2 decimal places
              price = parseFloat(price.toFixed(2));

              // Product direct URL link
              const productUrl = `https://www.itemku.com/en/product/${p.seo_string || p.slug || 'item'}/${p.id}`;

              // Title and category
              const title = p.name || p.title || 'Product Item';
              const categoryName = p.game_name || 'Game';

              // Delivery details
              const isInstant = p.use_auto_delivery || p.use_instant_delivery || p.use_fast_delivery || false;

              // Region parsing from title or server name
              let region = p.server_name || 'unknown';
              if (!region || region.toLowerCase() === 'unknown') {
                const textToSearch = `${title} ${p.seo_string || ''}`.toUpperCase();
                if (textToSearch.includes('GLOBAL')) region = 'Global';
                else if (textToSearch.includes('EU ') || textToSearch.includes(' EU') || textToSearch.includes('EUROPE')) region = 'EU';
                else if (textToSearch.includes('ASIA') || textToSearch.includes('SEA') || textToSearch.includes('SOUTHEAST-ASIA')) region = 'Asia';
                else if (textToSearch.includes('NA ') || textToSearch.includes(' NA') || textToSearch.includes('NORTH AMERICA') || textToSearch.includes('USA') || textToSearch.includes('US ')) region = 'NA';
                else if (textToSearch.includes('SA ') || textToSearch.includes(' SA') || textToSearch.includes('SOUTH AMERICA') || textToSearch.includes('LATAM')) region = 'SA';
              }

              products.push({
                id: p.id || (Date.now() + Math.random()),
                title: title.replace(/&#x27;/g, "'"),
                description: `Imported from Itemku live showcase feed: ${region} • ${p.item_type || 'Akun'}`,
                priceSell: price,
                priceBuy: price * 0.75, // mock buying price
                categoryId: p.item_type_id || 9999,
                categoryName: categoryName,
                count: p.stock || 99,
                platformSellList: [
                  {
                    platform: 'Itemku',
                    link: productUrl,
                    isSell: true,
                    countSell: p.stock || 99,
                    priceSell: price,
                  }
                ],
                buyLink: productUrl,
                sales: String(p.order_count || 0),
                rating: String(p.seller_rating || '4.8'),
                seller,
                region,
                instant: isInstant
              });
            });
            parsedFromNextData = true;
          }
        } catch (err: any) {
          console.error('Failed to parse __NEXT_DATA__ products:', err.message || err);
        }
      }

      // 2. Fallback to HTML Regex Parser if __NEXT_DATA__ parsing failed or returned no products
      if (!parsedFromNextData) {
        console.log('Falling back to HTML Regex Parser');
        const regex = /href="(?:https:\/\/www\.itemku\.com)?(?:\/en)?\/product\/([^"]+)"([\s\S]*?)<\/a>/g;
        let match;

        while ((match = regex.exec(html)) !== null) {
          const slugWithQuery = match[1];
          const innerHtml = match[2];

          // Clean slug (remove query params)
          const slug = slugWithQuery.split('?')[0];
          const productUrl = `https://www.itemku.com/en/product/${slug}`;

          // Extract Title
          let title = '';
          const titleMatch = innerHtml.match(/<p class="[^"]*font-bold[^"]*line-clamp-2[^"]*">([\s\S]*?)<\/p>/);
          if (titleMatch) {
            title = titleMatch[1].trim();
          } else {
            const titleDivMatch = innerHtml.match(/id="card-product-non-catalog-name"[^>]*>([\s\S]*?)<\/div>/);
            if (titleDivMatch) {
              const textMatch = titleDivMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/) || titleDivMatch[1].match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
              title = textMatch ? textMatch[1].replace(/<[^>]+>/g, '').trim() : titleDivMatch[1].replace(/<[^>]+>/g, '').trim();
            } else {
              const fallbackTitleMatch = innerHtml.match(/class="[^"]*line-clamp-2[^"]*"[^>]*>([\s\S]*?)<\/(?:span|p|h3)>/);
              if (fallbackTitleMatch) {
                title = fallbackTitleMatch[1].replace(/<[^>]+>/g, '').trim();
              } else {
                const imgAltMatch = innerHtml.match(/<img[^>]+alt="([^"]+)"/);
                if (imgAltMatch) {
                  title = imgAltMatch[1].trim();
                }
              }
            }
          }
          if (!title) continue;

          // Extract Category/Type
          let typeText = '';
          const typeMatch = innerHtml.match(/<p class="[^"]*text-suva-grey[^"]*line-clamp-1[^"]*">([\s\S]*?)<\/p>/);
          if (typeMatch) {
            typeText = typeMatch[1].replace(/&amp;/g, '&').replace(/&#x27;/g, "'").trim();
          } else {
            const typeDivMatch = innerHtml.match(/class="[^"]*text-[#909090][^"]*"[^>]*>([\s\S]*?)<\/div>/);
            if (typeDivMatch) {
              typeText = typeDivMatch[1].replace(/&amp;/g, '&').replace(/&#x27;/g, "'").trim();
            }
          }

          // Extract Price (e.g. "USD 22.95")
          let price = 0;
          const priceMatch = innerHtml.match(/<p class="[^"]*text-\[#F46200\][^"]*">([\s\S]*?)<\/p>/) || 
                             innerHtml.match(/USD\s*([\d.]+)/) || 
                             innerHtml.match(/text-\[#F46200\][^>]*>([\s\S]*?)<\/div>/) || 
                             innerHtml.match(/text-\[#F46200\][^>]*>([\s\S]*?)<\/p>/);
          if (priceMatch) {
            const cleanPriceText = priceMatch[1] ? priceMatch[1].replace(/[^\d.]/g, '') : priceMatch[0].replace(/[^\d.]/g, '');
            price = parseFloat(cleanPriceText) || 0;
          }

          // Extract Sales
          let sales = '0';
          const salesMatch = innerHtml.match(/<p class="[^"]*text-suva-grey[^"]*">(\d+)\s+sold<\/p>/) ||
                             innerHtml.match(/(\d+)\s*<!-- -->\s*<!-- -->\s*Sold/i) ||
                             innerHtml.match(/(\d+)\s*Sold/i) ||
                             innerHtml.match(/(\d+)\s*sold/i);
          if (salesMatch) {
            sales = salesMatch[1];
          }

          // Rating
          let rating = '4.8';
          const ratingTextMatch = innerHtml.match(/text-slate-655[^>]*>([\s\S]*?)<\/p>/) || 
                                  innerHtml.match(/text-slate-600[^>]*>([\s\S]*?)<\/p>/) ||
                                  innerHtml.match(/class="text-\[#1b1b1b\][^>]*>([\s\S]*?)<\/div>/);
          if (ratingTextMatch) {
            rating = ratingTextMatch[1].replace(/<[^>]+>/g, '').trim();
          }

          // Parse Game Name from request URL (highly robust as the page is a whitelisted game catalog)
          let gameName = '';
          try {
            const urlObj = new URL(url);
            const segments = urlObj.pathname.split('/').filter(s => s.length > 0);
            const gIndex = segments.indexOf('g');
            if (gIndex !== -1 && segments[gIndex + 1]) {
              const gameSlugPart = segments[gIndex + 1];
              gameName = gameSlugPart.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            }
          } catch (e) {}

          if (!gameName) {
            const slugParts = slug.split('-');
            const gameParts: string[] = [];
            for (const part of slugParts) {
              const lowerPart = part.toLowerCase();
              if (lowerPart.includes('gaming') || lowerPart.includes('store') || lowerPart.includes('shop') || lowerPart.includes('toko') || lowerPart.includes('hobbies') || lowerPart.includes('cyel')) {
                break;
              }
              gameParts.push(part);
            }
            gameName = gameParts.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            const words = gameName.split(' ');
            gameName = [...new Set(words)].join(' ');
            gameName = gameName.replace(/^\.+|\.+$/g, '').trim();
          }

          if (!gameName) {
            gameName = typeText.split('•').pop()?.trim() || 'Game';
          }

          const isInstant = innerHtml.includes('Instant') || innerHtml.includes('instant') || innerHtml.includes('ico-instant');

          if (!products.some(p => p.buyLink === productUrl)) {
            products.push({
              id: Date.now() + Math.random(),
              title: title.replace(/&#x27;/g, "'").replace(/&amp;/g, '&'),
              description: `Imported from Itemku live showcase feed: ${typeText || gameName}`,
              priceSell: price,
              priceBuy: price * 0.75, // mock buying price
              categoryId: 9999, // custom category ID
              categoryName: gameName,
              count: 99,
              platformSellList: [
                {
                  platform: 'Itemku',
                  link: productUrl,
                  isSell: true,
                  countSell: 99,
                  priceSell: price,
                }
              ],
              buyLink: productUrl,
              sales,
              rating,
              instant: isInstant
            });
          }
        }
      }

      return NextResponse.json({ products });
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error(`Scraper connection error check:`, err.message || err);
      return NextResponse.json({ error: 'Connection to Itemku failed or timed out' }, { status: 502 });
    }
  } catch (globalErr: any) {
    console.error('Check link error:', globalErr);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
