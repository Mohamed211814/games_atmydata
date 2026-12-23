import { NextResponse } from 'next/server';
import { readData } from '@/lib/db';
import { listSales } from '@/lib/sales';
import { buildScorecard } from '@/lib/suppliers';

export async function GET() {
  return NextResponse.json(buildScorecard(readData().products, listSales()));
}
