import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const url = 'https://funpay.com/en/';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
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
          { error: `Failed to fetch FunPay homepage. Status: ${response.status}` },
          { status: response.status }
        );
      }

      const html = await response.text();
      const games: Array<{ name: string; slug: string; lotId: string; url: string }> = [];

      // Regex to parse promo-game-item blocks from the homepage
      const gameItemRegex = /<div class="promo-game-item">([\s\S]*?)<\/ul>/g;
      let match;

      while ((match = gameItemRegex.exec(html)) !== null) {
        const block = match[1];

        // Extract game name
        const titleMatch = block.match(/<div class="game-title"[^>]*><a[^>]*>([\s\S]*?)<\/a><\/div>/);
        if (!titleMatch) continue;
        const gameName = titleMatch[1].replace(/<[^>]+>/g, '').trim();

        // Extract "Accounts" lot link (fallback to "Other" or the game link itself if "Accounts" isn't present)
        const accountsMatch = 
          block.match(/href="((?:https:\/\/funpay\.com)?\/en\/lots\/(\d+)\/)"[^>]*>Accounts<\/a>/i) || 
          block.match(/href="((?:https:\/\/funpay\.com)?\/en\/lots\/(\d+)\/)"[^>]*>Other<\/a>/i) ||
          block.match(/href="((?:https:\/\/funpay\.com)?\/en\/lots\/(\d+)\/)"/i);

        if (accountsMatch) {
          const lotUrl = accountsMatch[1].startsWith('http') ? accountsMatch[1] : `https://funpay.com${accountsMatch[1]}`;
          const lotId = accountsMatch[2];
          games.push({
            name: gameName,
            slug: gameName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            lotId,
            url: lotUrl,
          });
        }
      }

      // Sort games alphabetically by name
      games.sort((a, b) => a.name.localeCompare(b.name));

      return NextResponse.json(games);
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error('FunPay homepage fetch error:', err.message || err);
      return NextResponse.json({ error: 'Connection to FunPay failed or timed out.' }, { status: 502 });
    }
  } catch (globalErr: any) {
    console.error('Games list route error:', globalErr);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
