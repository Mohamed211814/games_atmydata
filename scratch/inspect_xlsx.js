const XLSX = require('xlsx');
const path = require('path');

try {
  const filePath = path.join(__dirname, '..', 'LoL-Accounts (2).xlsx');
  const workbook = XLSX.readFile(filePath);
  console.log('Sheets:', workbook.SheetNames);
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    console.log(`Sheet "${sheetName}" rows count:`, rows.length);
    console.log(`First 5 rows:`);
    console.log(JSON.stringify(rows.slice(0, 5), null, 2));
  }
} catch (err) {
  console.error('Error reading xlsx:', err);
}
