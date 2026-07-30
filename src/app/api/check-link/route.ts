import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json({ error: 'URL parameter is required' }, { status: 400 });
    }

    try {
      new URL(url);
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid URL format', status: 400 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.status === 404 || response.status >= 500) {
        return NextResponse.json({ ok: false, status: response.status });
      }

      return NextResponse.json({ ok: true, status: response.status });
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      console.warn(`Connection error checking URL ${url}:`, err instanceof Error ? err.message : err);
      return NextResponse.json({
        ok: true,
        skipped: true,
        error: 'Connection failed or timeout',
      });
    }
  } catch (globalErr: unknown) {
    console.error('Check link error:', globalErr);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
