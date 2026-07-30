import { NextResponse } from 'next/server';
import { readData } from '@/lib/db';

export async function GET() {
  try {
    const data = readData();
    const playhubConfig = (data.platformConfigs || []).find(
      (config) => config.name.toLowerCase() === 'playhub'
    );

    const headers: Record<string, string> = {
      'accept': 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };

    if (playhubConfig?.apiKey) {
      headers['Authorization'] = `Bearer ${playhubConfig.apiKey.trim()}`;
    }

    const requestUrl = 'https://api.playhub.com/api/market/game?want_short=false&limit=250';
    console.log(`[Playhub Catalog] Fetching games list from: ${requestUrl}`);
    
    const response = await fetch(requestUrl, {
      method: 'GET',
      headers,
    });

    const responseText = await response.text();
    let body: any = responseText;
    try {
      body = JSON.parse(responseText);
    } catch {}

    if (!response.ok) {
      console.error(`[Playhub Catalog] API responded with error status ${response.status}:`, responseText);
      return NextResponse.json(
        { error: body?.message || body?.error || 'Failed to fetch catalog from Playhub API' },
        { status: response.status }
      );
    }

    return NextResponse.json(body);
  } catch (error) {
    console.error('[Playhub Catalog] Error fetching games catalog:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
