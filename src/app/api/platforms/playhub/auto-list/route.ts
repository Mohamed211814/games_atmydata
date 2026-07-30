import { NextResponse } from 'next/server';
import { readData, writeData } from '@/lib/db';
import { PlatformSell } from '@/types';

type PlayhubOfferResponse = {
  id?: number;
  title?: string;
  status?: string;
  price?: number;
  in_stock?: number;
  is_auto_delivery?: boolean;
};

function buildPlayhubHeaders(apiKey: string) {
  return {
    'accept': 'application/json',
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey.trim()}`,
    'X-CSRF-TOKEN': '',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  };
}

function buildOfferLink(offerId: string | number) {
  return `https://www.playhub.com/offer/${offerId}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      productId,
      playhubCategoryId,
      playhubGameId,
      playhubGameProperties,
      playhubIsAutoDelivery,
      priceSell,
      countSell,
      title,
      description,
      publish,
    } = body;

    const parsedProductId = Number(productId);
    if (!Number.isFinite(parsedProductId)) {
      return NextResponse.json({ error: 'Select one valid product to list on Playhub.' }, { status: 400 });
    }

    const categoryId = Number(playhubCategoryId);
    if (!categoryId || !Number.isFinite(categoryId)) {
      return NextResponse.json({ error: 'Select a valid Playhub category.' }, { status: 400 });
    }

    const data = readData();
    const playhubConfig = (data.platformConfigs || []).find(
      (config) => config.name.toLowerCase() === 'playhub'
    );

    if (!playhubConfig?.apiKey) {
      return NextResponse.json(
        { error: 'Playhub API credentials are not configured. Add your Bearer Token on the Platforms page first.' },
        { status: 400 }
      );
    }

    const productIndex = data.products.findIndex((product) => product.id === parsedProductId);
    if (productIndex === -1) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const product = data.products[productIndex];
    const platforms = product.platformSellList || [];
    const playhubIndex = platforms.findIndex((platform) => platform.platform.toLowerCase() === 'playhub');
    const savedPlayhub = playhubIndex >= 0 ? platforms[playhubIndex] : undefined;

    let gamePropertiesObj = {};
    if (typeof playhubGameProperties === 'string' && playhubGameProperties.trim() !== '') {
      try {
        gamePropertiesObj = JSON.parse(playhubGameProperties);
      } catch {
        return NextResponse.json({ error: 'Game Properties must be a valid JSON object or string.' }, { status: 400 });
      }
    } else if (typeof playhubGameProperties === 'object' && playhubGameProperties !== null) {
      gamePropertiesObj = playhubGameProperties;
    }

    const playhub: PlatformSell = {
      platform: 'Playhub',
      link: savedPlayhub?.link || '',
      isSell: true,
      countSell: Number(countSell !== undefined ? countSell : (savedPlayhub?.countSell || product.count || 1)),
      priceSell: Number(priceSell !== undefined ? priceSell : (savedPlayhub?.priceSell || product.priceSell || 0)),
      offerId: savedPlayhub?.offerId,
      playhubCategoryId: categoryId,
      playhubGameId: playhubGameId ? Number(playhubGameId) : savedPlayhub?.playhubGameId,
      playhubGameProperties: JSON.stringify(gamePropertiesObj),
      playhubIsAutoDelivery: typeof playhubIsAutoDelivery === 'boolean' ? playhubIsAutoDelivery : savedPlayhub?.playhubIsAutoDelivery,
    };

    const finalPriceSell = playhub.priceSell;
    const finalCountSell = playhub.countSell;
    const finalIsAutoDelivery = !!playhub.playhubIsAutoDelivery;
    const shouldPublish = publish !== false;

    // Use current title/desc from UI or fallback to DB. Truncate title to 150 chars.
    const rawTitle = (title !== undefined && title !== null ? String(title) : product.title).trim();
    const finalTitle = rawTitle.slice(0, 150).trim();
    const finalDescription = (description !== undefined && description !== null ? String(description) : product.description).trim();

    const offerPayload = {
      title: finalTitle,
      description: finalDescription,
      price: Math.round(finalPriceSell * 100), // convert to minor units/cents
      in_stock: finalCountSell,
      is_auto_delivery: finalIsAutoDelivery,
      game_properties: gamePropertiesObj,
    };

    let offerId = playhub.offerId;
    let isNewListing = !offerId;

    if (offerId) {
      console.log(`[Playhub Auto-list] Updating existing Playhub offer ID: ${offerId}...`);
      const updateUrl = `https://api.playhub.com/api/market/seller/offer/${offerId}`;
      try {
        const updateRes = await fetch(updateUrl, {
          method: 'PUT',
          headers: buildPlayhubHeaders(playhubConfig.apiKey),
          body: JSON.stringify(offerPayload),
        });

        if (updateRes.status === 404) {
          console.warn(`[Playhub Auto-list] Offer ID ${offerId} not found on Playhub. Falling back to creating a new one.`);
          isNewListing = true;
          offerId = undefined;
        } else if (!updateRes.ok) {
          const updateErrText = await updateRes.text();
          console.error(`[Playhub Auto-list] Offer update request failed:`, updateErrText);
          return NextResponse.json(
            { error: `Playhub offer update failed: ${updateErrText || updateRes.statusText}` },
            { status: updateRes.status }
          );
        } else {
          console.log(`[Playhub Auto-list] Offer ${offerId} updated successfully.`);
        }
      } catch (err) {
        console.error(`[Playhub Auto-list] Exception during PUT update:`, err);
        return NextResponse.json({ error: 'Failed to communicate with Playhub API during update.' }, { status: 500 });
      }
    }

    if (isNewListing) {
      console.log(`[Playhub Auto-list] Creating a new draft Playhub offer for category ID: ${categoryId}...`);
      try {
        const createRes = await fetch('https://api.playhub.com/api/market/seller/offer', {
          method: 'POST',
          headers: buildPlayhubHeaders(playhubConfig.apiKey),
          body: JSON.stringify({
            category_id: categoryId,
            title: finalTitle,
            description: finalDescription,
            price: Math.round(finalPriceSell * 100), // convert to minor units/cents
            in_stock: finalCountSell,
            is_auto_delivery: finalIsAutoDelivery,
            game_properties: gamePropertiesObj,
          }),
        });

        const createText = await createRes.text();
        let createData: PlayhubOfferResponse = {};
        try {
          createData = JSON.parse(createText);
        } catch {}

        if (!createRes.ok || !createData.id) {
          console.error(`[Playhub Auto-list] Offer creation request failed:`, createText);
          return NextResponse.json(
            { error: `Playhub offer creation failed: ${createData.title || createText || createRes.statusText}` },
            { status: createRes.ok ? 400 : createRes.status }
          );
        }

        offerId = String(createData.id);
        console.log(`[Playhub Auto-list] Created draft offer ID: ${offerId}.`);

        // ALWAYS update the newly created draft offer details (title, description, price, etc.) on Playhub.
        // This is crucial because the draft creation endpoint only registers the offer shell, and details must be PUT.
        console.log(`[Playhub Auto-list] Updating newly created draft offer ID: ${offerId} with details...`);
        const updateUrl = `https://api.playhub.com/api/market/seller/offer/${offerId}`;
        const updateRes = await fetch(updateUrl, {
          method: 'PUT',
          headers: buildPlayhubHeaders(playhubConfig.apiKey),
          body: JSON.stringify(offerPayload),
        });

        if (!updateRes.ok) {
          const updateErrText = await updateRes.text();
          console.error(`[Playhub Auto-list] Newly created draft details update failed:`, updateErrText);
          return NextResponse.json(
            { error: `Playhub offer update failed: ${updateErrText || updateRes.statusText}` },
            { status: updateRes.status }
          );
        }
        console.log(`[Playhub Auto-list] Draft details updated successfully.`);
      } catch (err) {
        console.error(`[Playhub Auto-list] Exception during draft creation/update:`, err);
        return NextResponse.json({ error: 'Failed to communicate with Playhub API during creation/update.' }, { status: 500 });
      }
    }

    if (shouldPublish) {
      // Now publish the offer
      console.log(`[Playhub Auto-list] Publishing Playhub offer ID: ${offerId}...`);
      const publishUrl = `https://api.playhub.com/api/market/seller/offer/${offerId}/publish`;
      try {
        const publishRes = await fetch(publishUrl, {
          method: 'POST',
          headers: buildPlayhubHeaders(playhubConfig.apiKey),
          body: JSON.stringify(offerPayload),
        });

        const publishText = await publishRes.text();
        if (!publishRes.ok) {
          console.error(`[Playhub Auto-list] Offer publishing failed:`, publishText);
          return NextResponse.json(
            { error: `Playhub offer publishing failed: ${publishText || publishRes.statusText}` },
            { status: publishRes.status }
          );
        }
        console.log(`[Playhub Auto-list] Offer ID ${offerId} published successfully.`);
      } catch (err) {
        console.error(`[Playhub Auto-list] Exception during publish POST:`, err);
        return NextResponse.json({ error: 'Failed to communicate with Playhub API during publishing.' }, { status: 500 });
      }
    } else {
      console.log(`[Playhub Auto-list] Skipping publishing for offer ID: ${offerId} (publish=false)`);
    }

    const listingLink = buildOfferLink(offerId!);
    const updatedPlayhub: PlatformSell = {
      ...playhub,
      link: listingLink,
      isSell: shouldPublish,
      offerId,
    };

    const updatedProduct = {
      ...product,
      platformSellList:
        playhubIndex >= 0
          ? platforms.map((platform, index) => (index === playhubIndex ? updatedPlayhub : platform))
          : [updatedPlayhub, ...platforms],
    };

    data.products[productIndex] = updatedProduct;
    writeData(data);

    return NextResponse.json({
      success: true,
      offerId,
      listingLink,
      product: updatedProduct,
      message: shouldPublish
        ? `Product listed on Playhub. Offer ID: ${offerId}`
        : `Playhub draft created and category properties loaded. Offer ID: ${offerId}`,
    });
  } catch (error) {
    console.error('Playhub auto-list error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const offerId = searchParams.get('offerId');
    if (!offerId) {
      return NextResponse.json({ error: 'offerId is required' }, { status: 400 });
    }

    const data = readData();
    const playhubConfig = (data.platformConfigs || []).find(
      (config) => config.name.toLowerCase() === 'playhub'
    );

    if (!playhubConfig?.apiKey) {
      return NextResponse.json({ error: 'Playhub API credentials are not configured.' }, { status: 400 });
    }

    console.log(`[Playhub Get Offer] Fetching details for offer ID: ${offerId}`);
    const response = await fetch(`https://api.playhub.com/api/market/seller/offer/${offerId}`, {
      method: 'GET',
      headers: buildPlayhubHeaders(playhubConfig.apiKey),
    });

    const text = await response.text();
    let body: any = text;
    try {
      body = JSON.parse(text);
    } catch {}

    if (!response.ok) {
      return NextResponse.json({ error: body?.message || body?.error || 'Failed to fetch offer' }, { status: response.status });
    }

    return NextResponse.json(body);
  } catch (error) {
    console.error('[Playhub Get Offer] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
