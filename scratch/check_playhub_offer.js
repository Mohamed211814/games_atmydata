const fs = require('fs');
const path = require('path');

async function test() {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'data.json'), 'utf-8'));
    const config = (data.platformConfigs || []).find(c => c.name.toLowerCase() === 'playhub');
    if (!config?.apiKey) {
      console.log('No Playhub API key found.');
      return;
    }

    // Let's find any offer ID in our products
    let offerId = 'a1fdc2b7-0364-4e76-b340-1b2872215247'; // from data.json line 366
    
    console.log('Fetching offer details for ID:', offerId);
    const res = await fetch(`https://api.playhub.com/api/market/seller/offer/${offerId}`, {
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${config.apiKey.trim()}`
      }
    });

    console.log('Offer Response status:', res.status);
    const body = await res.json();
    console.log('Offer keys:', Object.keys(body));
    console.log('Offer properties field:', body.properties);
    console.log('Offer game_properties field:', body.game_properties);
    if (body.category) {
      console.log('Category Keys in Offer response:', Object.keys(body.category));
      console.log('Category gameProperties in Offer response:', body.category.gameProperties);
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

test();
