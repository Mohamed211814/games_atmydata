const fs = require('fs');

async function test() {
  const url = 'https://funpay.com/en/lots/offer?id=70946155';
  console.log('Fetching', url);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    console.log('Status:', res.status);
    const html = await res.text();
    fs.writeFileSync('scratch/funpay_lot.html', html);
    console.log('Saved to scratch/funpay_lot.html. Parsing...');
    
    // Look for description classes like "param-item" or "desc"
    const descriptionBlock = html.match(/<div class="param-item[^"]*">[\s\S]*?<\/div>/g) || [];
    console.log('Found param-items:', descriptionBlock.length);
    descriptionBlock.forEach((block, idx) => {
      console.log(`Param-item [${idx}]:`, block.replace(/<[^>]+>/g, ' ').trim());
    });

    const textAreas = html.match(/<div class="[^"]*desc[^"]*">([\s\S]*?)<\/div>/g) || [];
    console.log('Found desc divs:', textAreas.length);
    textAreas.forEach((block, idx) => {
      console.log(`Desc Div [${idx}]:`, block.replace(/<[^>]+>/g, ' ').trim());
    });
  } catch (e) {
    console.error(e);
  }
}
test();
