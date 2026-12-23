import { NextResponse } from 'next/server';
import { activityTypes, listActivity } from '@/lib/activity';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productId = Number(searchParams.get('productId'));
  return NextResponse.json({
    entries: listActivity({
      type: searchParams.get('type') || undefined,
      productId: Number.isFinite(productId) && productId > 0 ? productId : undefined,
      limit: Number(searchParams.get('limit')) || 300,
    }),
    types: activityTypes(),
  });
}
