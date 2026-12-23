import { NextResponse } from 'next/server';
import { runBuyLinkCheck } from '@/lib/buyLinkCheck';
import { handleSupplierLoss } from '@/lib/protection';

export async function POST(req: Request) {
  try {
    let categoryId: number | 'all' = 'all';
    try {
      const body = await req.json();
      if (body && (typeof body.categoryId === 'number' || body.categoryId === 'all')) {
        categoryId = body.categoryId;
      }
    } catch {
      // Body may be empty, default to 'all'
    }

    const result = await runBuyLinkCheck(categoryId);
    await handleSupplierLoss(result.newlyBrokenIds, result.failedLinks);

    return NextResponse.json({
      success: true,
      totalChecked: result.totalChecked,
      failedLinks: result.failedLinks,
    });
  } catch (error) {
    console.error('Page-render buy-link check error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
