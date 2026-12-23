import { NextResponse } from 'next/server';
import { getSavedSearch, runSavedSearch } from '@/lib/savedSearches';

/** Body: { id } — runs one saved search now. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const search = getSavedSearch(Number(body?.id));
  if (!search) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    return NextResponse.json(await runSavedSearch(search));
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Run failed' }, { status: 502 });
  }
}
