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

    const res = await fetch('https://api.playhub.com/api/market/game?want_short=false&limit=250', {
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${config.apiKey.trim()}`
      }
    });
    const body = await res.json();
    const games = body.data || [];
    if (games.length > 0) {
      const firstGame = games.find(g => g.categories && g.categories.length > 0) || games[0];
      console.log('Game:', firstGame.title);
      if (firstGame.categories && firstGame.categories.length > 0) {
        const cat = firstGame.categories[0];
        console.log('Category Keys:', Object.keys(cat));
        console.log('Category Title:', cat.title);
        console.log('Category gameProperties:', cat.gameProperties);
      } else {
        console.log('No categories found for this game.');
      }
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

test();
