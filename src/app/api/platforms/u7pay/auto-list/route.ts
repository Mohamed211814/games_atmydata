import { NextResponse } from 'next/server';
import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { PlatformSell } from '@/types';

type U7CreateOfferResponse = {
  code?: number;
  msg?: string;
  data?: boolean | string | number | Record<string, unknown>;
};

type U7OfferRecord = Record<string, unknown>;

function buildU7Headers(appId: string, appSecret: string) {
  const credentials = Buffer.from(`${appId.trim()}:${appSecret.trim()}`).toString('base64');

  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Basic ${credentials}`,
  };
}

function parseU7AttributeList(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .filter((attr) => attr?.spuAttributeIdA)
      .map((attr) => ({
        spuAttributeIdA: String(attr.spuAttributeIdA).trim(),
        spuAttributeIdB: attr.spuAttributeIdB ? String(attr.spuAttributeIdB).trim() : '',
      }));
  }

  if (typeof value !== 'string' || !value.trim()) return [];

  return value
    .split(',')
    .map((pair) => {
      const [spuAttributeIdA, spuAttributeIdB = ''] = pair.split(':').map((part) => part.trim());
      return { spuAttributeIdA, spuAttributeIdB };
    })
    .filter((attr) => attr.spuAttributeIdA);
}

function buildU7OfferLink(offerId: string, platform: PlatformSell) {
  const params = new URLSearchParams({
    offerId,
    spuId: platform.u7SpuId || '',
    businessId: platform.u7BusinessId || '',
  });

  if (platform.u7PlatId) params.set('platId', platform.u7PlatId);
  if (platform.u7RegionId) params.set('regionId', platform.u7RegionId);
  return `https://www.u7buy.com/offer/other-detail?${params.toString()}`;
}

function findU7OfferId(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (!value || typeof value !== 'object') return '';

  const record = value as Record<string, unknown>;
  const directValue =
    record.offerId ||
    record.offer_id ||
    record.offerNo ||
    record.offer_no;

  if (directValue && directValue !== value) {
    const nested = findU7OfferId(directValue);
    if (nested) return nested;
  }

  for (const nestedValue of Object.values(record)) {
    const nested = findU7OfferId(nestedValue);
    if (nested) return nested;
  }

  return '';
}

function findU7OfferIdInText(value: string): string {
  const keyMatch = value.match(/"(?:offerId|offer_id|offerNo|offer_no|id)"\s*:\s*"?([A-Za-z0-9_-]{6,})"?/i);
  if (keyMatch?.[1]) return keyMatch[1];

  const dataMatch = value.match(/"data"\s*:\s*"?([A-Za-z0-9_-]{6,})"?/i);
  return dataMatch?.[1] && dataMatch[1] !== 'true' ? dataMatch[1] : '';
}

function findU7OfferLink(value: unknown): string {
  if (!value || typeof value !== 'object') return '';

  const record = value as Record<string, unknown>;
  const directValue = record.link || record.url || record.offerUrl || record.offer_url || record.listingLink || record.listing_link;
  if (typeof directValue === 'string' && /^https?:\/\//i.test(directValue)) {
    return directValue;
  }

  for (const nestedValue of Object.values(record)) {
    const nested = findU7OfferLink(nestedValue);
    if (nested) return nested;
  }

  return '';
}

function findU7SpuIdFromLink(value: string) {
  try {
    return new URL(value).searchParams.get('spuId') || '';
  } catch {
    return '';
  }
}

function collectU7OfferRecords(value: unknown): U7OfferRecord[] {
  if (!value || typeof value !== 'object') return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectU7OfferRecords(item));
  }

  const record = value as U7OfferRecord;
  const records: U7OfferRecord[] = findU7OfferId(record) ? [record] : [];

  for (const nestedValue of Object.values(record)) {
    records.push(...collectU7OfferRecords(nestedValue));
  }

  return records;
}

function findMatchingU7OfferRecord(value: unknown, productTitle: string, platform: PlatformSell) {
  const title = productTitle.trim().toLowerCase();
  const records = collectU7OfferRecords(value);

  return (
    records.find((record) => {
      const offerName = String(record.offerName || record.title || record.name || '').trim().toLowerCase();
      const businessId = String(record.businessId || record.business_id || '');
      const entityId = String(record.entityId || record.entity_id || '');
      const spuId = String(record.spuId || record.spu_id || '');

      return (
        (!offerName || offerName === title) &&
        (!platform.u7BusinessId || !businessId || businessId === platform.u7BusinessId) &&
        (!platform.u7EntityId || !entityId || entityId === platform.u7EntityId) &&
        (!platform.u7SpuId || !spuId || spuId === platform.u7SpuId)
      );
    }) || records[0]
  );
}

async function findCreatedU7Offer(productTitle: string, platform: PlatformSell, appId: string, appSecret: string) {
  const filters = {
    businessId: platform.u7BusinessId || '',
    entityId: platform.u7EntityId || '',
    offerName: productTitle.trim(),
    sort: '7',
  };
  const queryAttempts = [
    new URLSearchParams({ pageNum: '1', pageSize: '20', ...filters }),
    new URLSearchParams({
      pageNum: '1',
      pageSize: '20',
      bo: JSON.stringify({
        businessId: filters.businessId,
        entityId: filters.entityId,
        offerName: filters.offerName,
        sort: Number(filters.sort),
      }),
    }),
    new URLSearchParams({
      pageNum: '1',
      pageSize: '20',
      'bo.businessId': filters.businessId,
      'bo.entityId': filters.entityId,
      'bo.offerName': filters.offerName,
      'bo.sort': filters.sort,
    }),
  ];

  for (const query of queryAttempts) {
    const response = await fetch(`https://openapi.u7buy.com/prod-api/open-api/offer_common/list?${query.toString()}`, {
      headers: buildU7Headers(appId, appSecret),
    });

    const text = await response.text();
    let parsed: U7CreateOfferResponse = {};
    try {
      parsed = JSON.parse(text);
    } catch {}

    if (!response.ok || parsed.code !== 200) continue;

    const match = findMatchingU7OfferRecord(parsed.data, productTitle, platform);
    if (match) return match;
  }

  return undefined;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      productId,
      priceSell,
      countSell,
      u7SpuId,
      u7EntityId,
      u7BusinessId,
      u7PlatId,
      u7RegionId,
      u7ServerId,
      u7DeliveryType,
      u7DeliveryTime,
      u7SpuAttrList,
    } = body;

    const parsedProductId = Number(productId);
    if (!Number.isFinite(parsedProductId)) {
      return NextResponse.json({ error: 'Select one valid product to list on U7Pay.' }, { status: 400 });
    }

    const data = readData();
    const u7Config = (data.platformConfigs || []).find((config) => {
      const name = config.name.toLowerCase();
      return name === 'u7pay' || name === 'u7buy';
    });

    if (!u7Config?.userId || !u7Config?.apiKey) {
      return NextResponse.json(
        { error: 'U7Pay AppId and AppSecret are required on the Platforms page.' },
        { status: 400 }
      );
    }

    const productIndex = data.products.findIndex((product) => product.id === parsedProductId);
    if (productIndex === -1) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const product = data.products[productIndex];
    const platforms = product.platformSellList || [];
    const u7Index = platforms.findIndex((platform) => {
      const name = platform.platform.toLowerCase();
      return name === 'u7pay' || name === 'u7buy';
    });
    const savedU7 = u7Index >= 0 ? platforms[u7Index] : undefined;
    const parsedU7Attributes = parseU7AttributeList(u7SpuAttrList);
    const u7: PlatformSell = {
      platform: 'U7Pay',
      link: savedU7?.link || '',
      isSell: true,
      countSell: Number(countSell || savedU7?.countSell || product.count || 1),
      priceSell: Number(priceSell || savedU7?.priceSell || product.priceSell || 0),
      offerId: savedU7?.offerId,
      u7SpuId: typeof u7SpuId === 'string' && u7SpuId.trim() ? u7SpuId.trim() : savedU7?.u7SpuId,
      u7EntityId: typeof u7EntityId === 'string' && u7EntityId.trim() ? u7EntityId.trim() : savedU7?.u7EntityId,
      u7BusinessId: typeof u7BusinessId === 'string' && u7BusinessId.trim() ? u7BusinessId.trim() : savedU7?.u7BusinessId,
      u7PlatId: typeof u7PlatId === 'string' && u7PlatId.trim() ? u7PlatId.trim() : savedU7?.u7PlatId,
      u7RegionId: typeof u7RegionId === 'string' && u7RegionId.trim() ? u7RegionId.trim() : savedU7?.u7RegionId,
      u7ServerId: typeof u7ServerId === 'string' && u7ServerId.trim() ? u7ServerId.trim() : savedU7?.u7ServerId,
      u7DeliveryType: typeof u7DeliveryType === 'string' && u7DeliveryType.trim() ? u7DeliveryType.trim() : savedU7?.u7DeliveryType,
      u7DeliveryTime: typeof u7DeliveryTime === 'string' && u7DeliveryTime.trim() ? u7DeliveryTime.trim() : savedU7?.u7DeliveryTime,
      u7SpuAttrList: parsedU7Attributes.length ? parsedU7Attributes : savedU7?.u7SpuAttrList,
    };

    const missing = [
      !u7.u7SpuId ? 'U7 SPU ID' : '',
      !u7.u7EntityId ? 'U7 Entity/Game ID' : '',
      !u7.u7BusinessId ? 'U7 Business ID' : '',
      !u7.u7DeliveryType ? 'U7 Delivery Type ID' : '',
    ].filter(Boolean);

    if (missing.length > 0) {
      return NextResponse.json({ error: `Missing required U7Pay fields: ${missing.join(', ')}.` }, { status: 400 });
    }

    const inventory = Math.max(1, Number(u7.countSell || product.count || 1));
    const price = Math.max(0.01, Number(u7.priceSell || product.priceSell || 0)).toFixed(2);
    const payload = {
      spuId: u7.u7SpuId,
      businessId: u7.u7BusinessId,
      entityId: u7.u7EntityId,
      offerName: product.title.trim(),
      platId: u7.u7PlatId || '',
      regionId: u7.u7RegionId || '',
      serverId: u7.u7ServerId || '',
      unit: '',
      buyMin: '',
      spuAttrList: u7.u7SpuAttrList || [],
      inventory: String(inventory),
      inventoryWarning: '1',
      deliveryTime: u7.u7DeliveryTime || '300',
      deliveryType: u7.u7DeliveryType,
      description: product.description.trim(),
      stockPrice: price,
      priceUsd: price,
    };

    const response = await fetch('https://openapi.u7buy.com/prod-api/open-api/game_service_offer/v2', {
      method: 'POST',
      headers: buildU7Headers(u7Config.userId, u7Config.apiKey),
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    let parsedResponse: U7CreateOfferResponse = {};
    try {
      parsedResponse = JSON.parse(responseText);
    } catch {}

    if (!response.ok || parsedResponse.code !== 200) {
      return NextResponse.json(
        { error: `U7Pay create offer failed: ${parsedResponse.msg || responseText || `U7Pay API responded with status ${response.status}`}` },
        { status: response.ok ? 400 : response.status }
      );
    }

    const responseOfferId = findU7OfferId(parsedResponse.data) || findU7OfferIdInText(responseText);
    const createdOfferRecord = responseOfferId
      ? undefined
      : await findCreatedU7Offer(product.title, u7, u7Config.userId, u7Config.apiKey);
    const offerId = responseOfferId || findU7OfferId(createdOfferRecord);
    const listingLink =
      findU7OfferLink(parsedResponse.data) ||
      findU7OfferLink(parsedResponse) ||
      findU7OfferLink(createdOfferRecord);
    const finalListingLink = listingLink || (offerId ? buildU7OfferLink(offerId, u7) : u7.link);
    const rowOfferId = findU7SpuIdFromLink(finalListingLink) || u7.u7SpuId || offerId || u7.offerId;
    const updatedU7: PlatformSell = {
      ...u7,
      platform: 'U7Pay',
      link: finalListingLink,
      isSell: true,
      countSell: inventory,
      priceSell: Number(price),
      offerId: rowOfferId,
    };

    const updatedProduct = {
      ...product,
      platformSellList:
        u7Index >= 0
          ? platforms.map((platform, index) => (index === u7Index ? updatedU7 : platform))
          : [updatedU7, ...platforms],
    };

    // The platform API calls above take a while: write only this platform row into
    // fresh data so other edits made in the meantime are kept.
    const savedProduct = updateData((fresh) => {
      const freshProduct = fresh.products.find((p) => p.id === product.id);
      if (!freshProduct) return updatedProduct;
      const list = freshProduct.platformSellList || [];
      const rowIndex = list.findIndex((p) => ['u7pay', 'u7buy'].includes(p.platform.toLowerCase()));
      freshProduct.platformSellList = rowIndex >= 0
        ? list.map((p, i) => (i === rowIndex ? updatedU7 : p))
        : [updatedU7, ...list];
      return freshProduct;
    });
    logActivity('listing', `Listed "${product.title}" on U7Pay (offer ${updatedU7.offerId || 'n/a'})`, product.id);

    return NextResponse.json({
      success: true,
      offerId: rowOfferId,
      listingLink: updatedU7.link,
      product: savedProduct,
      message: rowOfferId ? `Product listed on U7Pay. Offer ID: ${rowOfferId}` : 'Product listed on U7Pay.',
    });
  } catch (error) {
    console.error('U7Pay auto-list error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
