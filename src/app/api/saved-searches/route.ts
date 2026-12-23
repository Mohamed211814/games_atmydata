import { NextResponse } from 'next/server';
import { createSavedSearch, deleteSavedSearch, getSavedSearch, listSavedSearches, resetBaseline, sanitizeSavedSearch, updateSavedSearch } from '@/lib/savedSearches';
import { logActivity } from '@/lib/activity';

export async function GET() {
  return NextResponse.json(listSavedSearches());
}

export async function POST(req: Request) {
  try {
    return NextResponse.json(createSavedSearch(await req.json()), { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid saved search' }, { status: 400 });
  }
}

/** Body: { id, ...fields } — enabled toggle, rename, or a full edit. */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const current = Number.isInteger(id) ? getSavedSearch(id) : undefined;
  if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const clean = sanitizeSavedSearch({ ...current, ...body });
    // Changing what is searched starts a new baseline, so old matches do not alert.
    const fields = ['source', 'url', 'keyword', 'excludeKeywords', 'minPrice', 'maxPrice', 'minRating', 'minSales',
      'instantOnly', 'compareEldoradoGameUrl', 'minMarginPercent'] as const;
    if (fields.some((f) => (current[f] ?? '') !== (clean[f] ?? ''))) resetBaseline(id);
    const updated = updateSavedSearch(id, clean);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid saved search' }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const current = Number.isInteger(id) ? getSavedSearch(id) : undefined;
  if (!current || !deleteSavedSearch(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  logActivity('saved-search', `Saved search "${current.name}" deleted`);
  return NextResponse.json({ success: true });
}
