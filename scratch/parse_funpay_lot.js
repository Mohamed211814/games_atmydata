const fs = require('fs');
const html = fs.readFileSync('scratch/funpay_lot.html', 'utf8');

const regex = /<div class="param-item[^"]*">([\s\S]*?)<\/div>/g;
let match;
let count = 0;
while ((match = regex.exec(html)) !== null && count < 10) {
  console.log(`--- PARAM ITEM ${count} ---`);
  console.log(match[1]);
  count++;
}
