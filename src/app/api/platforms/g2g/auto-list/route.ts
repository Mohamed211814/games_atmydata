import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readData, updateData } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { PlatformSell } from '@/types';

type G2GCreateOfferResponse = {
  code?: number;
  message?: string;
  error?: string;
  payload?: {
    offer_id?: string;
  };
};

type G2GDeliveryMethod = {
  delivery_method_id: string;
  delivery_code: string;
  delivery_name?: string;
};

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

function getRequiredG2GFieldErrors(g2g: PlatformSell | undefined, userId?: string) {
  const errors: string[] = [];

  if (!userId?.trim()) errors.push('G2G User ID');
  if (!g2g?.g2gProductId?.trim()) errors.push('G2G Product ID');
  if (!g2g?.g2gOfferAttributes?.length && (!g2g?.g2gAttributeGroupId?.trim() || !g2g?.g2gAttributeId?.trim())) {
    errors.push('G2G Attribute selections');
  }

  return errors;
}

function buildOfferLink(offerId: string) {
  return `https://www.g2g.com/offers/list?status=live&q=${encodeURIComponent(offerId)}`;
}

/**
 * Fetch delivery methods for a product from the G2G attributes endpoint.
 * Returns the selected delivery_method_id plus all available methods for debugging.
 */
async function fetchDeliveryMethods(
  productId: string,
  apiKey: string,
  secretKey: string,
  userId: string
): Promise<{ selectedId: string | null; allMethods: G2GDeliveryMethod[] }> {
  const path = `/v2/products/${encodeURIComponent(productId)}/attributes`;
  try {
    const response = await fetch(`https://open-api.g2g.com${path}`, {
      headers: buildG2GHeaders(apiKey, secretKey, userId, path),
    });
    if (!response.ok) {
      console.warn('[G2G] Failed to fetch product attributes, status:', response.status);
      return { selectedId: null, allMethods: [] };
    }

    const data = await response.json();
    const allMethods: G2GDeliveryMethod[] = data?.payload?.delivery_method_list || [];
    console.log('[G2G] Available delivery methods:', JSON.stringify(allMethods, null, 2));

    if (!allMethods.length) {
      return { selectedId: null, allMethods };
    }

    // Prefer manual/chat delivery methods over automated direct_top_up
    const manualPriority = ['chat_delivery', 'chat', 'manual', 'manual_delivery', 'standard_delivery', 'standard'];
    for (const code of manualPriority) {
      const found = allMethods.find((m) => m.delivery_code === code);
      if (found) {
        console.log('[G2G] Selected manual delivery method:', found.delivery_code, found.delivery_method_id);
        return { selectedId: found.delivery_method_id, allMethods };
      }
    }

    // Fall back to any method that is NOT direct_top_up (automated)
    const nonAuto = allMethods.find((m) => m.delivery_code !== 'direct_top_up');
    if (nonAuto) {
      console.log('[G2G] Selected non-auto delivery method:', nonAuto.delivery_code, nonAuto.delivery_method_id);
      return { selectedId: nonAuto.delivery_method_id, allMethods };
    }

    // Only direct_top_up available — no true manual option for this product
    console.warn('[G2G] Only direct_top_up delivery method available — product may require automated delivery');
    return { selectedId: allMethods[0].delivery_method_id, allMethods };
  } catch (err) {
    console.error('[G2G] Error fetching delivery methods:', err);
    return { selectedId: null, allMethods: [] };
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      productId,
      link,
      priceSell,
      countSell,
      g2gProductId,
      g2gAttributeGroupId,
      g2gAttributeId,
      g2gOfferAttributes,
      g2gDeliveryTime,
      g2gCurrency,
    } = body;

    const parsedProductId = Number(productId);
    if (!Number.isFinite(parsedProductId)) {
      console.error('[G2G API Auto-List Error] Invalid product ID:', productId);
      return NextResponse.json({ error: 'Select one valid product to list on G2G.', payload: body, response: { error: 'Invalid product ID' } }, { status: 400 });
    }

    const data = readData();
    const g2gConfig = (data.platformConfigs || []).find((config) => config.name.toLowerCase() === 'g2g');

    if (!g2gConfig?.apiKey || !g2gConfig?.secretKey) {
      console.error('[G2G API Auto-List Error] G2G API credentials are not configured.');
      return NextResponse.json(
        {
          error: 'G2G API credentials are not configured. Add your G2G API key and secret on the Platforms page first.',
          payload: body,
          response: { error: 'Credentials not configured' }
        },
        { status: 400 }
      );
    }

    const productIndex = data.products.findIndex((product) => product.id === parsedProductId);
    if (productIndex === -1) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const product = data.products[productIndex];
    const platforms = product.platformSellList || [];
    const g2gIndex = platforms.findIndex((platform) => platform.platform.toLowerCase() === 'g2g');
    const savedG2G = g2gIndex >= 0 ? platforms[g2gIndex] : undefined;
    const g2g: PlatformSell = {
      platform: 'G2G',
      link: typeof link === 'string' ? link.trim() : savedG2G?.link || '',
      isSell: true,
      countSell: Number(countSell || savedG2G?.countSell || product.count || 1),
      priceSell: Number(priceSell || savedG2G?.priceSell || product.priceSell || 0),
      offerId: savedG2G?.offerId,
      g2gProductId: typeof g2gProductId === 'string' && g2gProductId.trim() ? g2gProductId.trim() : savedG2G?.g2gProductId,
      g2gAttributeGroupId: typeof g2gAttributeGroupId === 'string' && g2gAttributeGroupId.trim() ? g2gAttributeGroupId.trim() : savedG2G?.g2gAttributeGroupId,
      g2gAttributeId: (g2gAttributeId !== undefined && g2gAttributeId !== null && g2gAttributeId !== '') ? String(g2gAttributeId).trim() : savedG2G?.g2gAttributeId,
      g2gOfferAttributes: Array.isArray(g2gOfferAttributes)
        ? g2gOfferAttributes
          .filter((attr) => attr?.attribute_group_id && attr?.attribute_id !== undefined && attr?.attribute_id !== null && attr?.attribute_id !== '')
          .map((attr) => ({
            attribute_group_id: String(attr.attribute_group_id).trim(),
            attribute_id: String(attr.attribute_id).trim(),
          }))
        : savedG2G?.g2gOfferAttributes,
      g2gDeliveryTime: typeof g2gDeliveryTime === 'string' && g2gDeliveryTime.trim() ? g2gDeliveryTime.trim() : savedG2G?.g2gDeliveryTime,
      g2gCurrency: typeof g2gCurrency === 'string' && g2gCurrency.trim() ? g2gCurrency.trim().toUpperCase() : savedG2G?.g2gCurrency,
    };

    // Removed local field validation check (allowing request to go through to G2G for validation)

    const apiQty = Math.max(1, Number(g2g.countSell || product.count || 1));
    const unitPrice = Math.max(0.01, Number(g2g.priceSell || product.priceSell || 0));
    const currency = (g2g.g2gCurrency || 'USD').trim().toUpperCase();
    const g2gProductIdClean = (g2g.g2gProductId || '').trim();

    try {
      const attributesPath = `/v2/products/${g2gProductIdClean}/attributes`;
      const attributesRes = await fetch(`https://open-api.g2g.com${attributesPath}`, {
        headers: buildG2GHeaders(
          (g2gConfig.apiKey || '').trim(),
          (g2gConfig.secretKey || '').trim(),
          (g2gConfig.userId || '').trim(),
          attributesPath
        )
      });
      const attributesData = await attributesRes.json();
      console.log("=== [G2G API Debug] Product Catalog Attributes ===");
      console.log(JSON.stringify(attributesData?.payload?.attribute_group_list || attributesData, null, 2));

      // Save to local file for direct inspection
      const fs = require('fs');
      fs.writeFileSync('g2g-attributes.json', JSON.stringify(attributesData, null, 2));
    } catch (e) {
      console.error("[G2G API Debug] Failed to fetch attributes for logs:", e);
    }

    const selectedOfferAttributes = g2g.g2gOfferAttributes?.length
      ? g2g.g2gOfferAttributes
      : (g2g.g2gAttributeGroupId && g2g.g2gAttributeId)
        ? [
          {
            attribute_group_id: (g2g.g2gAttributeGroupId || '').trim(),
            attribute_id: (g2g.g2gAttributeId || '').trim(),
          },
        ]
        : [];

    // offer_attributes use attribute_group_id / attribute_id directly (not collection_id / dataset_id)
    const offerAttributes = selectedOfferAttributes.map((attribute) => ({
      attribute_group_id: attribute.attribute_group_id,
      attribute_id: attribute.attribute_id,
    }));

    // Fetch delivery methods — pick manual (non-direct_top_up) if available
    const { selectedId: deliveryMethodId, allMethods: deliveryMethodsList } = await fetchDeliveryMethods(
      g2gProductIdClean,
      (g2gConfig.apiKey || '').trim(),
      (g2gConfig.secretKey || '').trim(),
      (g2gConfig.userId || '').trim()
    );

    const isManualDelivery = deliveryMethodsList.some(
      (m) => m.delivery_method_id === deliveryMethodId && m.delivery_code !== 'direct_top_up'
    );

    // Build payload — G2G requires title and description
    const offerTitle = product.title.trim();
    const offerDescription = product.description?.trim() || offerTitle;

    const offerPayload: Record<string, unknown> = {
      product_id: g2gProductIdClean,
      title: offerTitle,
      description: offerDescription,
      currency,
      unit_price: unitPrice,
      min_qty: 1,
      // delivery_method_ids: [],
      // delivery_speed: "manual",
      // delivery_speed_details: [{ min: 1, max: 2147483647, delivery_time: 10 }],
      // api_qty: 0 disables automated API inventory delivery (manual fulfillment)
      api_qty: 1,
      low_stock_alert_qty: 0,
      sales_territory_settings: {
        settings_type: 'global',
        countries: [],
      },
      // delivery_method_ids: deliveryMethodId ? [deliveryMethodId] : [],
    };

    if (offerAttributes.length > 0) {
      offerPayload.offer_attributes = offerAttributes;
    }

    const canonicalUrl = '/v2/offers';
    console.log("=== [G2G API] Outgoing Offer Payload ===");
    console.log(JSON.stringify(offerPayload, null, 2));
    const response = await fetch('https://open-api.g2g.com/v2/offers', {
      method: 'POST',
      headers: buildG2GHeaders(
        (g2gConfig.apiKey || '').trim(),
        (g2gConfig.secretKey || '').trim(),
        (g2gConfig.userId || '').trim(),
        canonicalUrl
      ),
      body: JSON.stringify(offerPayload),
    });

    const responseText = await response.text();
    let parsedResponse: G2GCreateOfferResponse = {};
    try {
      parsedResponse = JSON.parse(responseText);
    } catch { }

    if (!response.ok || parsedResponse.code !== 20000001 || !parsedResponse.payload?.offer_id) {
      const g2gMessage = parsedResponse.message || parsedResponse.error || responseText || `G2G API responded with status ${response.status}`;
      console.error('[G2G API Auto-List Error] G2G API Request Failed with status:', response.status);
      console.error('[G2G API Auto-List Error] Outgoing Payload:', JSON.stringify(offerPayload, null, 2));
      console.error('[G2G API Auto-List Error] Incoming Response:', responseText);
      return NextResponse.json(
        {
          error: `G2G create offer failed: ${g2gMessage}`,
          payload: offerPayload,
          response: parsedResponse
        },
        { status: response.ok ? 400 : response.status }
      );
    }

    const offerId = parsedResponse.payload.offer_id;
    const updatedG2G: PlatformSell = {
      ...g2g,
      link: buildOfferLink(offerId),
      isSell: true,
      countSell: apiQty,
      priceSell: unitPrice,
      offerId,
      g2gCurrency: currency,
      g2gDeliveryTime: String(g2gDeliveryTime || savedG2G?.g2gDeliveryTime || '1'),
    };

    const updatedProduct = {
      ...product,
      platformSellList:
        g2gIndex >= 0
          ? platforms.map((platform, index) => (index === g2gIndex ? updatedG2G : platform))
          : [updatedG2G, ...platforms],
    };

    // The platform API calls above take a while: write only this platform row into
    // fresh data so other edits made in the meantime are kept.
    const savedProduct = updateData((fresh) => {
      const freshProduct = fresh.products.find((p) => p.id === product.id);
      if (!freshProduct) return updatedProduct;
      const list = freshProduct.platformSellList || [];
      const rowIndex = list.findIndex((p) => p.platform.toLowerCase() === 'g2g');
      freshProduct.platformSellList = rowIndex >= 0
        ? list.map((p, i) => (i === rowIndex ? updatedG2G : p))
        : [updatedG2G, ...list];
      return freshProduct;
    });
    logActivity('listing', `Listed "${product.title}" on G2G (offer ${updatedG2G.offerId || 'n/a'})`, product.id);

    return NextResponse.json({
      success: true,
      offerId,
      product: savedProduct,
      message: `Product listed on G2G. Offer ID: ${offerId}`,
      debug: {
        deliveryMethodUsed: deliveryMethodId,
        deliveryMethodCode: deliveryMethodsList.find((m) => m.delivery_method_id === deliveryMethodId)?.delivery_code || null,
        isManualDelivery,
        allAvailableMethods: deliveryMethodsList,
      },
    });
  } catch (error) {
    console.error('G2G auto-list error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
