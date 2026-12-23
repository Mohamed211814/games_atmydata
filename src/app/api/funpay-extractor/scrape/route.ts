import { NextResponse } from 'next/server';
import { FunPayError, scrapeFunPayLots } from '@/lib/funpay';

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url');
  if (!url) return NextResponse.json({ error: 'url is required' }, { status: 400 });
  try {
    const { products } = await scrapeFunPayLots(url);
    return NextResponse.json({ products });
  } catch (err: any) {
    if (err instanceof FunPayError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('FunPay scrape error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
