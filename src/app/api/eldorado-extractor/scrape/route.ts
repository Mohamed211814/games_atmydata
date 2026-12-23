import { NextResponse } from 'next/server';
import { parseEldoradoGameId, searchEldoradoOffers, toExtractorItem } from '@/lib/eldorado';

// GET /api/eldorado-extractor/scrape?url=<eldorado category link>
//   optional: q (keyword), min, max (USD), instant=1, sort=price, limit (max offers, default 500)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url') || '';

  if (!/^https:\/\/(www\.)?eldorado\.gg\//i.test(url)) {
    return NextResponse.json({ error: 'Only eldorado.gg links are allowed' }, { status: 400 });
  }
  const gameId = parseEldoradoGameId(url);
  if (!gameId) {
    return NextResponse.json(
      { error: 'Could not read the game from this link. Use a category link like https://www.eldorado.gg/genshin-impact-accounts/a/39-0-0' },
      { status: 400 }
    );
  }

  const num = (key: string) => {
    const v = searchParams.get(key);
    return v === null || v.trim() === '' ? undefined : Number(v);
  };

  try {
    const { results, total } = await searchEldoradoOffers({
      gameId,
      searchQuery: searchParams.get('q')?.trim() || undefined,
      minPrice: num('min'),
      maxPrice: num('max'),
      instantOnly: searchParams.get('instant') === '1',
      sortByPrice: searchParams.get('sort') === 'price',
      maxResults: num('limit'),
    });
    return NextResponse.json({ products: results.map(toExtractorItem), total });
  } catch (err) {
    console.error('[Eldorado Extractor] scrape error:', err);
    return NextResponse.json({ error: 'Connection to Eldorado failed or timed out' }, { status: 502 });
  }
}
