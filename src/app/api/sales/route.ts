import { NextResponse } from 'next/server';
import { addSale, removeSale, listSales, updateSale } from '@/lib/sales';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return NextResponse.json(listSales({
    from: searchParams.get('from') || undefined,
    to: searchParams.get('to') || undefined,
  }));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const productId = Number(body.productId);
    const salePrice = Number(body.salePrice);
    if (!Number.isFinite(productId)) return NextResponse.json({ error: 'Choose the product that sold' }, { status: 400 });
    if (typeof body.platform !== 'string' || !body.platform.trim()) return NextResponse.json({ error: 'Choose the platform it sold on' }, { status: 400 });
    if (!(salePrice > 0)) return NextResponse.json({ error: 'Sale price must be above 0' }, { status: 400 });
    const optNum = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v));
    const sale = addSale({
      productId,
      platform: body.platform.trim(),
      salePrice,
      feePercent: optNum(body.feePercent),
      buyCost: optNum(body.buyCost),
      soldAt: typeof body.soldAt === 'string' && body.soldAt ? body.soldAt : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
      reduceStock: body.reduceStock !== false,
    });
    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to record sale';
    return NextResponse.json({ error: message }, { status: message === 'Product not found' ? 404 : 500 });
  }
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => ({}));
  const sale = updateSale(Number(body.id), { accountProblem: body.accountProblem, note: body.note });
  return sale ? NextResponse.json(sale) : NextResponse.json({ error: 'Sale not found' }, { status: 404 });
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => ({}));
  return removeSale(Number(body.id), body.restoreStock === true)
    ? NextResponse.json({ success: true })
    : NextResponse.json({ error: 'Sale not found' }, { status: 404 });
}
