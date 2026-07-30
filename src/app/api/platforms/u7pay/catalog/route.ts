import { NextResponse } from 'next/server';
import { readData } from '@/lib/db';

function buildU7Headers(appId: string, appSecret: string) {
  const credentials = Buffer.from(`${appId.trim()}:${appSecret.trim()}`).toString('base64');

  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Basic ${credentials}`,
  };
}

function getU7Config() {
  const data = readData();
  return (data.platformConfigs || []).find((config) => {
    const name = config.name.toLowerCase();
    return name === 'u7pay' || name === 'u7buy';
  });
}

export async function GET(request: Request) {
  try {
    const config = getU7Config();
    if (!config?.userId || !config?.apiKey) {
      return NextResponse.json(
        { error: 'U7Pay AppId and AppSecret are required on the Platforms page.' },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const upstreamParams = new URLSearchParams();
    let path = '';

    if (type === 'spu_list') {
      path = '/prod-api/open-api/game_service_offer/v2/get_spu_list';
      const keyword = url.searchParams.get('keyword') || url.searchParams.get('spuName') || '';
      if (keyword) upstreamParams.set('keyword', keyword);
      if (url.searchParams.get('pageNum')) upstreamParams.set('pageNum', url.searchParams.get('pageNum')!);
      if (url.searchParams.get('pageSize')) upstreamParams.set('pageSize', url.searchParams.get('pageSize')!);
    } else if (type === 'spu_detail') {
      path = '/prod-api/open-api/game_service_offer/v2/get_spu_detail';
      const spuId = url.searchParams.get('spuId')?.trim();
      const businessId = url.searchParams.get('businessId')?.trim();
      const entityId = url.searchParams.get('entityId')?.trim();
      if (!spuId || !businessId || !entityId) {
        return NextResponse.json({ error: 'U7 SPU ID, Business ID, and Entity ID are required.' }, { status: 400 });
      }
      upstreamParams.set('spuId', spuId);
      upstreamParams.set('businessId', businessId);
      upstreamParams.set('entityId', entityId);
    } else {
      return NextResponse.json({ error: 'Unsupported U7Pay catalog lookup type.' }, { status: 400 });
    }

    const requestUrl = `https://openapi.u7buy.com${path}${upstreamParams.toString() ? `?${upstreamParams.toString()}` : ''}`;
    const response = await fetch(requestUrl, {
      headers: buildU7Headers(config.userId, config.apiKey),
    });

    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {}

    if (!response.ok) {
      const errorBody = body as { msg?: string; message?: string; error?: string };
      return NextResponse.json(
        {
          error: errorBody.msg || errorBody.message || errorBody.error || 'Failed to load U7Pay catalog data.',
          details: body,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('U7Pay catalog lookup error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
