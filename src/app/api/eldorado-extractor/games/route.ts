import { NextResponse } from 'next/server';
import { fetchEldoradoGames } from '@/lib/eldorado';

export async function GET() {
  try {
    const games = await fetchEldoradoGames();
    if (games.length === 0) {
      return NextResponse.json({ error: 'No account categories found on the Eldorado homepage.' }, { status: 502 });
    }
    return NextResponse.json(games);
  } catch (err) {
    console.error('[Eldorado Extractor] games error:', err);
    return NextResponse.json({ error: 'Connection to Eldorado failed or timed out.' }, { status: 502 });
  }
}
