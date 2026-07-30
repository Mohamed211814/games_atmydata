import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 });
    }

    if (!url.startsWith('https://funpay.com') && !url.startsWith('https://www.funpay.com')) {
      return NextResponse.json({ error: 'Only funpay.com urls are allowed' }, { status: 400 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      console.log(`[FunPay Details Scraper] Fetching listing details from: ${url}`);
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
          { error: `Failed to fetch listing page. Status: ${response.status}` },
          { status: response.status }
        );
      }

      const html = await response.text();

      // Find the page header title as fallback
      const pageTitleMatch = html.match(/<h1>([\s\S]*?)<\/h1>/);
      const pageTitle = pageTitleMatch ? pageTitleMatch[1].replace(/<[^>]+>/g, '').trim() : '';

      // Find all param-item blocks
      const paramItemRegex = /<div class="param-item[^"]*">([\s\S]*?)<\/div>/g;
      let match;
      const specs: Array<{ key: string; val: string }> = [];
      let shortDescription = '';
      let detailedDescription = '';

      while ((match = paramItemRegex.exec(html)) !== null) {
        const block = match[1];

        // Extract heading/label
        const h5Match = block.match(/<h5[^>]*>([\s\S]*?)<\/h5>/);
        if (!h5Match) continue;
        const key = h5Match[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

        // Skip pricing inputs calculations or balanced payment specs
        if (
          key.toLowerCase().includes('your account will be charged') ||
          key.toLowerCase().includes('payment discount') ||
          key.toLowerCase().includes('remaining price')
        ) {
          continue;
        }

        // Extract value
        const valMatch = block.match(/<div[^>]*>([\s\S]*?)<\/div>/) || [null, block.replace(/<h5[^>]*>([\s\S]*?)<\/h5>/, '')];
        const rawVal = valMatch[1] || '';
        const val = rawVal
          .replace(/<br\s*\/?>/gi, '\n') // convert linebreaks
          .replace(/<[^>]+>/g, '')      // strip other html
          .replace(/&nbsp;/g, ' ')
          .replace(/&#039;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ')
          .trim();

        if (!val) continue;

        if (key.toLowerCase() === 'short description') {
          shortDescription = val;
        } else if (key.toLowerCase() === 'detailed description') {
          // Keep line breaks for detailed description to preserve spacing
          detailedDescription = rawVal
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/g, ' ')
            .replace(/&#039;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&')
            .split('\n')
            .map(line => line.trim())
            .join('\n')
            .trim();
        } else {
          specs.push({ key, val });
        }
      }

      // Format specs into combined raw details text representation
      let rawDetails = '';
      if (pageTitle) {
        rawDetails += `Listing Title Context: ${pageTitle}\n\n`;
      }
      if (shortDescription) {
        rawDetails += `Short Description:\n${shortDescription}\n\n`;
      }
      if (detailedDescription) {
        rawDetails += `Detailed Description:\n${detailedDescription}\n\n`;
      }
      if (specs.length > 0) {
        rawDetails += `Specifications:\n`;
        specs.forEach(spec => {
          rawDetails += `- ${spec.key}: ${spec.val}\n`;
        });
      }

      rawDetails = rawDetails.trim();

      if (!rawDetails) {
        // Fallback to searching standard page description selectors if param-item parser missed everything
        const descMatch = html.match(/<div class="[^"]*desc[^"]*">([\s\S]*?)<\/div>/i);
        if (descMatch) {
          rawDetails = descMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        }
      }

      return NextResponse.json({
        success: true,
        title: pageTitle || shortDescription,
        shortDescription,
        detailedDescription,
        specs,
        rawDetails
      });
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error(`[FunPay Details Scraper] fetch error:`, err.message || err);
      return NextResponse.json({ error: 'Connection to FunPay details page timed out' }, { status: 502 });
    }
  } catch (globalErr: any) {
    console.error('[FunPay Details Scraper] global error:', globalErr);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
