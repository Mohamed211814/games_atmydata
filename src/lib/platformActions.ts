import { readData } from '@/lib/db';
import { PlatformConfig } from '@/types';
import crypto from 'crypto';

export function parseJsonRecord(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export async function updateG2GOfferAvailableQuantity(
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


export async function updateU7BuyOfferStatus(offerId: string, appId: string, apiKey: string, status: 'active' | 'inactive') {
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


export function findPlatformConfig(platform: string): PlatformConfig | undefined {
  const key = platform.toLowerCase();
  return (readData().platformConfigs || []).find((c) => {
    const name = c.name.toLowerCase();
    if (key === 'u7pay' || key === 'u7buy') return name === 'u7pay' || name === 'u7buy';
    return name === key;
  });
}

/** Platforms whose offers this app can pause through their API. */
export function canPauseViaApi(platform: string): boolean {
  return ['g2g', 'u7pay', 'u7buy'].includes(platform.toLowerCase());
}

/**
 * Stops selling an offer: G2G -> available quantity 0, U7Pay -> inactive.
 * ok is also true when the platform says the offer no longer exists.
 */
export async function pauseOffer(platform: string, offerId: string): Promise<{ ok: boolean; message: string }> {
  const config = findPlatformConfig(platform);
  if (!config) return { ok: false, message: `No API credentials saved for ${platform}` };
  const key = platform.toLowerCase();

  if (key === 'g2g') {
    const sellerId = config.userId?.trim();
    if (!sellerId) return { ok: false, message: 'G2G user ID is missing in platform settings' };
    const result = await updateG2GOfferAvailableQuantity(offerId.trim(), sellerId, config.apiKey, config.secretKey);
    if ('error' in result) return { ok: false, message: 'Could not reach the G2G API' };
    if (result.status < 400) return { ok: true, message: 'G2G quantity set to 0' };
    if (result.status === 404 || /not\s*found|not\s*exist/i.test(result.body)) return { ok: true, message: 'G2G offer already gone' };
    return { ok: false, message: `G2G API returned HTTP ${result.status}` };
  }

  if (key === 'u7pay' || key === 'u7buy') {
    const result = await updateU7BuyOfferStatus(offerId.trim(), config.userId || '', config.apiKey, 'inactive');
    if ('error' in result) return { ok: false, message: 'Could not reach the U7Pay API' };
    const parsed = parseJsonRecord(result.body);
    if (result.status < 400 && parsed.code === 200) return { ok: true, message: 'U7Pay offer set to inactive' };
    return { ok: false, message: `U7Pay API: ${typeof parsed.msg === 'string' ? parsed.msg : `HTTP ${result.status}`}` };
  }

  return { ok: false, message: `${platform} has no API pause; pause it on the site` };
}
