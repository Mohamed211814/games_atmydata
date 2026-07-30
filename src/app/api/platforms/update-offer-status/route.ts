import { NextResponse } from 'next/server';
import { readData } from '@/lib/db';
import crypto from 'crypto';

function parseJsonRecord(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

async function updateG2GOfferAvailableQuantity(
  offerId: string,
  sellerId: string,
  apiKey: string,
  secretKey: string
) {
  const timestamp = Date.now().toString();
  // Use v2 endpoint per official G2G Postman collection
  const canonicalUrl = `/v2/offers/${offerId}`;
  const canonicalString = canonicalUrl + apiKey + sellerId + timestamp;

  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(canonicalString)
    .digest('hex');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'g2g-api-key': apiKey,
    'g2g-timestamp': timestamp,
    'g2g-signature': signature,
    'g2g-user-id': sellerId,
    'g2g-userid': sellerId,
  };

  try {
    const url = `https://open-api.g2g.com/v2/offers/${encodeURIComponent(offerId)}`;
    const payload = { api_qty: 0 };
    console.log(`[UpdateOfferStatus] Dispatching G2G v2 PATCH api_qty=0: URL="${url}", payload=${JSON.stringify(payload)}`);
    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    console.log(`[UpdateOfferStatus] G2G v2 PATCH response: ${response.status}. Body:`, text);
    return { status: response.status, body: text };
  } catch (err) {
    console.error(`[UpdateOfferStatus] G2G v2 PATCH request failed for offer ID ${offerId}:`, err);
    return { error: err };
  }
}


async function updatePlayhubOfferStatus(offerId: string, apiKey: string, status: 'active' | 'inactive') {
  const url = `https://api.playhub.com/api/market/seller/offer/${offerId}/status`;
  try {
    console.log(`[UpdateOfferStatus] Sending Playhub PATCH status update for offer ID: ${offerId} to: ${status}...`);
    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
        'X-CSRF-TOKEN': '',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({ status }),
    });

    const text = await response.text();
    console.log(`[UpdateOfferStatus] Playhub PATCH status response status: ${response.status}. Body:`, text);
    return { status: response.status, body: text };
  } catch (err) {
    console.error(`[UpdateOfferStatus] Playhub PATCH status request failed for offer ID ${offerId}:`, err);
    return { error: err };
  }
}

async function updateU7BuyOfferStatus(offerId: string, appId: string, apiKey: string, status: 'active' | 'inactive') {
  const url = `https://openapi.u7buy.com/prod-api/open-api/offer_common/status`;
  const credentials = Buffer.from(`${appId.trim()}:${apiKey.trim()}`).toString('base64');
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Basic ${credentials}`,
  };

  const statusNum = status === 'active' ? 1 : 0;

  try {
    console.log(`[UpdateOfferStatus] Attempting status update on U7Buy for offer ID: ${offerId} to: ${status} (status: ${statusNum}) using "Game Service"...`);
    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify([
        {
          offerId: offerId.trim(),
          businessType: 'Game Service',
          status: statusNum,
        }
      ]),
    });

    const text = await response.text();
    console.log(`[UpdateOfferStatus] U7Buy Response for "Game Service": status=${response.status}, body=`, text);

    const parsed = parseJsonRecord(text);

    if (response.ok && parsed.code === 200) {
      return { status: response.status, body: text };
    }

    console.log(`[UpdateOfferStatus] "Game Service" update attempt failed or returned code ${parsed.code}. Retrying with "Digital Product"...`);
    const retryResponse = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify([
        {
          offerId: offerId.trim(),
          businessType: 'Digital Product',
          status: statusNum,
        }
      ]),
    });

    const retryText = await retryResponse.text();
    console.log(`[UpdateOfferStatus] U7Buy Response for "Digital Product": status=${retryResponse.status}, body=`, retryText);
    return { status: retryResponse.status, body: retryText };
  } catch (err) {
    console.error(`[UpdateOfferStatus] U7Buy Request failed for offer ID ${offerId}:`, err);
    return { error: err };
  }
}

export async function POST(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const body = await request.json();
    const offerId = typeof body.offerId === 'string' ? body.offerId : requestUrl.searchParams.get('offerId');
    const platform = typeof body.platform === 'string' ? body.platform : requestUrl.searchParams.get('platform');

    console.log(`[UpdateOfferStatus] Incoming POST request: platform="${platform}", offerId="${offerId}"`);

    if (!offerId || typeof offerId !== 'string' || offerId.trim() === '') {
      console.warn(`[UpdateOfferStatus] Validation failed: offerId is missing or invalid`);
      return NextResponse.json({ error: 'Offer ID is required' }, { status: 400 });
    }
    if (!platform || typeof platform !== 'string' || platform.trim() === '') {
      console.warn(`[UpdateOfferStatus] Validation failed: platform name is missing or invalid`);
      return NextResponse.json({ error: 'Platform name is required' }, { status: 400 });
    }
    const data = readData();
    const platformConfigs = data.platformConfigs || [];
    const platKey = platform.toLowerCase();
    const config = platformConfigs.find((c) => {
      const nameLower = c.name.toLowerCase();
      if (platKey === 'u7pay' || platKey === 'u7buy') {
        return nameLower === 'u7pay' || nameLower === 'u7buy';
      }
      return nameLower === platKey;
    });

    if (!config) {
      console.warn(`[UpdateOfferStatus] Config lookup failed: credentials for "${platform}" not found`);
      return NextResponse.json(
        { error: `No configuration credentials found for platform "${platform}". Please configure them on the Platforms page first.` },
        { status: 404 }
      );
    }

    console.log(`[UpdateOfferStatus] Loaded config for "${config.name}". Redirecting to "${platKey}" handler.`);

    // G2G logic: send only { api_qty: 0 } to the v1 offer endpoint.
    if (platKey === 'g2g') {
      if (body.api_qty !== 0) {
        return NextResponse.json({ error: 'G2G update requires api_qty: 0.' }, { status: 400 });
      }

      const sellerId = config.userId?.trim();
      if (!sellerId) {
        return NextResponse.json({ error: 'G2G seller/user ID is required for api_qty update.' }, { status: 400 });
      }

      console.log(`[UpdateOfferStatus] Dispatching G2G api_qty 0 request for offer ID: ${offerId}...`);
      const result = await updateG2GOfferAvailableQuantity(offerId.trim(), sellerId, config.apiKey, config.secretKey);
      if ('error' in result) {
        console.error(`[UpdateOfferStatus] G2G communication error:`, result.error);
        return NextResponse.json({ error: 'Failed to communicate with G2G API' }, { status: 500 });
      }
      if (result.status >= 400) {
        let errorMsg = `G2G API responded with status ${result.status}`;
        const parsed = parseJsonRecord(result.body);
        if (typeof parsed.message === 'string') errorMsg += `: ${parsed.message}`;
        else if (result.body) errorMsg += `: ${result.body}`;
        if (result.status === 404 || /not\s*found|not\s*exist|already/i.test(errorMsg)) {
          console.warn(`[UpdateOfferStatus] G2G offer not found. Continuing local api_qty update: ${errorMsg}`);
          return NextResponse.json({
            success: true,
            alreadyNotFound: true,
            status: result.status,
            body: result.body,
            message: 'G2G offer was not found. Local listing can still be set to 0.'
          });
        }
        console.warn(`[UpdateOfferStatus] G2G API error response: ${errorMsg}`);
        return NextResponse.json({ error: errorMsg }, { status: result.status });
      }
      console.log(`[UpdateOfferStatus] G2G offer api_qty updated successfully. Status code: ${result.status}`);
      return NextResponse.json({
        success: true,
        status: result.status,
        body: result.body,
        message: 'Successfully set G2G api_qty to 0.'
      });
    }

    const status = typeof body.status === 'string' ? body.status : undefined;
    if (!status || (status !== 'active' && status !== 'inactive')) {
      console.warn(`[UpdateOfferStatus] Validation failed: status "${status}" is invalid`);
      return NextResponse.json({ error: 'Status must be either "active" or "inactive"' }, { status: 400 });
    }

    // Playhub logic
    if (platKey === 'playhub') {
      console.log(`[UpdateOfferStatus] Dispatching Playhub PATCH status request to: ${status} for offer ID: ${offerId}...`);
      const result = await updatePlayhubOfferStatus(offerId.trim(), config.apiKey, status);
      if ('error' in result) {
        console.error(`[UpdateOfferStatus] Playhub communication error:`, result.error);
        return NextResponse.json({ error: 'Failed to communicate with Playhub API' }, { status: 500 });
      }
      if (result.status === 401) {
        console.warn(`[UpdateOfferStatus] Playhub API authentication failed (401)`);
        return NextResponse.json({
          error: 'Playhub API authentication failed (401: Unauthenticated). Your Bearer Token is incorrect or expired. Please update it on the Selling Platforms configuration page.'
        }, { status: 401 });
      }
      if (result.status === 404) {
        console.warn(`[UpdateOfferStatus] Playhub offer not found/already deleted (404)`);
        return NextResponse.json({
          error: 'Offer already deleted or not found on Playhub.'
        }, { status: 404 });
      }
      if (result.status >= 400) {
        let errorMsg = `Playhub API responded with status ${result.status}`;
        const parsed = parseJsonRecord(result.body);
        if (typeof parsed.message === 'string') errorMsg += `: ${parsed.message}`;
        else if (typeof parsed.error === 'string') errorMsg += `: ${parsed.error}`;
        else if (result.body) errorMsg += `: ${result.body}`;
        console.warn(`[UpdateOfferStatus] Playhub API error response: ${errorMsg}`);
        return NextResponse.json({ error: errorMsg }, { status: result.status });
      }
      console.log(`[UpdateOfferStatus] Playhub status updated successfully. Status code: ${result.status}`);
      return NextResponse.json({
        success: true,
        status: result.status,
        body: result.body,
        message: `Successfully updated Playhub offer status to ${status}.`
      });
    }

    // U7Buy / U7Pay logic
    if (platKey === 'u7pay' || platKey === 'u7buy') {
      console.log(`[UpdateOfferStatus] Dispatching U7Buy PUT status request to: ${status} for offer ID: ${offerId}...`);
      const result = await updateU7BuyOfferStatus(offerId.trim(), config.userId || '', config.apiKey, status);

      if ('error' in result) {
        console.error(`[UpdateOfferStatus] U7Buy communication error:`, result.error);
        return NextResponse.json({ error: 'Failed to communicate with U7Buy API' }, { status: 500 });
      }

      const parsed = parseJsonRecord(result.body);

      if (result.status >= 400 || parsed.code !== 200) {
        let errorMsg = `U7Buy API responded with status ${result.status}`;
        if (typeof parsed.msg === 'string') {
          errorMsg += `: ${parsed.msg}`;
        } else if (result.body) {
          errorMsg += `: ${result.body}`;
        }
        console.warn(`[UpdateOfferStatus] U7Buy API error response: ${errorMsg}`);
        return NextResponse.json({ error: errorMsg }, { status: result.status >= 400 ? result.status : 400 });
      }

      console.log(`[UpdateOfferStatus] U7Buy status updated successfully. Status code: ${result.status}`);
      return NextResponse.json({
        success: true,
        status: result.status,
        body: result.body,
        message: `Successfully updated U7Buy offer status to ${status}.`
      });
    }

    console.warn(`[UpdateOfferStatus] Platform "${platform}" is not supported for updates`);
    return NextResponse.json(
      { error: `Status update is not supported for platform "${platform}" yet.` },
      { status: 400 }
    );
  } catch (error) {
    console.error('[UpdateOfferStatus] POST uncaught error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
