import { NextResponse } from 'next/server';
import { updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';

/** Body: { id, problem } — flags the bought account as bad; an empty problem clears it. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const problem = typeof body?.problem === 'string' ? body.problem.trim().slice(0, 300) : '';
  const product = updateData((data) => {
    const p = data.products.find((x) => x.id === id);
    if (!p) return null;
    if (problem) p.supplierProblem = problem;
    else delete p.supplierProblem;
    return p;
  });
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  logActivity('product', problem ? `Flagged "${product.title}" as a bad account: ${problem}` : `Cleared the bad-account flag on "${product.title}"`, id);
  return NextResponse.json(product);
}
