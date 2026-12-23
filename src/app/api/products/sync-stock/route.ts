import { NextResponse } from 'next/server';
import { runStockSync } from '@/lib/stockSync';

export async function POST() {
  try {
    return NextResponse.json(await runStockSync());
  } catch (error) {
    console.error('[Stock Sync] Uncaught fatal error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
