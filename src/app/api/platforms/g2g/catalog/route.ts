import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readData } from '@/lib/db';

function buildG2GHeaders(apiKey: string, secretKey: string, userId: string, canonicalUrl: string) {
  const timestamp = Date.now().toString();
  const canonicalString = canonicalUrl + apiKey + userId + timestamp;
  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(canonicalString)
    .digest('hex');

  return {
    'Content-Type': 'application/json',
    'g2g-api-key': apiKey,
    'g2g-userid': userId,
    'g2g-user-id': userId,
    'g2g-timestamp': timestamp,
    'g2g-signature': signature,
  };
}

function getCatalogTarget(searchParams: URLSearchParams) {
  const type = searchParams.get('type');

  if (type === 'services') {
    return { path: '/v2/services', query: 'language=en' };
  }

  if (type === 'brands') {
    const serviceId = searchParams.get('serviceId')?.trim();
    const q = searchParams.get('q')?.trim();
    if (!serviceId) return { error: 'G2G service ID is required to load brands.' };
    return {
      path: `/v2/services/${encodeURIComponent(serviceId)}/brands`,
      query: new URLSearchParams({ language: 'en', ...(q ? { q } : {}) }).toString(),
    };
  }

  if (type === 'products') {
    const serviceId = searchParams.get('serviceId')?.trim();
    const brandId = searchParams.get('brandId')?.trim();
    const q = searchParams.get('q')?.trim();
    if (!serviceId || !brandId) return { error: 'G2G service ID and brand ID are required to load products.' };
    const productParams = new URLSearchParams({
      service_id: serviceId,
      brand_id: brandId,
      ...(q ? { q } : {}),
    });

    return {
      path: '/v2/products',
      query: productParams.toString(),
    };
  }

  if (type === 'attributes') {
    const productId = searchParams.get('productId')?.trim();
    if (!productId) return { error: 'G2G product ID is required to load attributes.' };
    return { path: `/v2/products/${encodeURIComponent(productId)}/attributes`, query: '' };
  }

  return { error: 'Unsupported G2G catalog lookup type.' };
}

export async function GET(request: Request) {
  try {
    const data = readData();
    const g2gConfig = (data.platformConfigs || []).find((config) => config.name.toLowerCase() === 'g2g');

    if (!g2gConfig?.apiKey || !g2gConfig?.secretKey || !g2gConfig?.userId) {
      return NextResponse.json(
        { error: 'G2G API key, secret, and user ID are required on the Platforms page.' },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    const type = url.searchParams.get('type');

    if (type === 'brands') {
      const serviceId = url.searchParams.get('serviceId')?.trim();
      const q = url.searchParams.get('q')?.trim();
      if (!serviceId) {
        return NextResponse.json({ error: 'G2G service ID is required to load brands.' }, { status: 400 });
      }

      let allBrands: any[] = [];
      let afterCursor: string | null = null;
      let hasMore = true;
      let iterations = 0;

      while (hasMore && iterations < 50) {
        iterations++;
        const queryParams = new URLSearchParams({
          language: 'en',
          ...(q ? { q } : {}),
          ...(afterCursor ? { after: afterCursor } : {}),
        });
        const path = `/v2/services/${encodeURIComponent(serviceId)}/brands`;
        const requestUrl = `https://open-api.g2g.com${path}?${queryParams.toString()}`;

        const response = await fetch(requestUrl, {
          headers: buildG2GHeaders(g2gConfig.apiKey.trim(), g2gConfig.secretKey.trim(), g2gConfig.userId.trim(), path),
        });

        const text = await response.text();
        let body: any;
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }

        if (!response.ok) {
          return NextResponse.json(
            {
              error: body?.message || body?.error || 'Failed to load G2G brands.',
              details: body,
            },
            { status: response.status }
          );
        }

        const brandList = body?.payload?.brand_list || [];
        allBrands = allBrands.concat(brandList);

        afterCursor = body?.payload?.after || null;
        if (!afterCursor || brandList.length === 0) {
          hasMore = false;
        }
      }

      return NextResponse.json({
        code: 20000001,
        payload: {
          brand_list: allBrands,
        }
      });
    }

    const target = getCatalogTarget(url.searchParams);

    if ('error' in target) {
      return NextResponse.json({ error: target.error }, { status: 400 });
    }

    const requestUrl = `https://open-api.g2g.com${target.path}${target.query ? `?${target.query}` : ''}`;
    const response = await fetch(requestUrl, {
      headers: buildG2GHeaders(g2gConfig.apiKey.trim(), g2gConfig.secretKey.trim(), g2gConfig.userId.trim(), target.path),
    });

    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {}

    if (!response.ok) {
      const errorBody = body as { message?: string; error?: string; warning?: string };
      return NextResponse.json(
        {
          error: errorBody.message || errorBody.error || errorBody.warning || 'Failed to load G2G catalog data.',
          details: body,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('G2G catalog lookup error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
