const fs = require('fs');
const crypto = require('crypto');

function buildG2GHeaders(apiKey, secretKey, userId, canonicalUrl) {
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

async function run() {
  try {
    const rawData = fs.readFileSync('data/data.json', 'utf8');
    const data = JSON.parse(rawData);
    const g2gConfig = (data.platformConfigs || []).find((config) => config.name.toLowerCase() === 'g2g');
    
    if (!g2gConfig || !g2gConfig.apiKey || !g2gConfig.secretKey || !g2gConfig.userId) {
      console.error("G2G configuration is missing or incomplete in data.json");
      return;
    }

    console.log("Using G2G User ID:", g2gConfig.userId);

    // 1. Fetch Services to find the Accounts service
    console.log("\n--- Fetching Services ---");
    const servicesPath = '/v2/services';
    const servicesRes = await fetch(`https://open-api.g2g.com${servicesPath}?language=en`, {
      headers: buildG2GHeaders(g2gConfig.apiKey.trim(), g2gConfig.secretKey.trim(), g2gConfig.userId.trim(), servicesPath)
    });
    
    console.log("Services status:", servicesRes.status);
    const servicesData = await servicesRes.json();
    const accountsService = (servicesData?.payload?.service_list || []).find(s => s.service_name === 'Accounts');
    
    if (!accountsService) {
      console.error("Accounts service not found in G2G services list");
      console.log("All services returned:", JSON.stringify(servicesData, null, 2));
      return;
    }

    console.log("Found Accounts Service. ID:", accountsService.service_id);

    // 2. Fetch Brands for Accounts service
    console.log(`\n--- Fetching Brands for service ${accountsService.service_id} ---`);
    const brandsPath = `/v2/services/${accountsService.service_id}/brands`;
    const brandsRes = await fetch(`https://open-api.g2g.com${brandsPath}?language=en`, {
      headers: buildG2GHeaders(g2gConfig.apiKey.trim(), g2gConfig.secretKey.trim(), g2gConfig.userId.trim(), brandsPath)
    });

    console.log("Brands status:", brandsRes.status);
    const brandsData = await brandsRes.json();
    console.log("Brands response:", JSON.stringify(brandsData, null, 2));

  } catch (err) {
    console.error("Error in G2G test script:", err);
  }
}

run();
