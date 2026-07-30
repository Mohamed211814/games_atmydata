import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { readData } from '@/lib/db';

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const templateFile = formData.get('template') as File | null;
    const conditionsFile = formData.get('conditions') as File | null;
    const additionalInfo = (formData.get('additionalInfo') as string | null) || '';
    const gameName = (formData.get('gameName') as string | null) || '';
    const selectedProductIdsRaw = (formData.get('selectedProductIds') as string | null) || '';

    if (!templateFile) {
      return NextResponse.json({ error: 'No template file provided.' }, { status: 400 });
    }

    // ── 1. Parse selected product IDs ─────────────────────────────────────────
    const selectedIds = selectedProductIdsRaw
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));

    if (selectedIds.length === 0) {
      return NextResponse.json({ error: 'No products selected.' }, { status: 400 });
    }

    // ── 2. Load actual products from DB ───────────────────────────────────────
    const db = readData();
    const selectedProducts = db.products.filter((p) => selectedIds.includes(p.id));

    if (selectedProducts.length === 0) {
      return NextResponse.json({ error: 'Selected products not found in database.' }, { status: 404 });
    }

    // Build a clean product summary (only the fields useful for the sheet)
    const productSummaries = selectedProducts.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      priceSell: p.priceSell,
      priceBuy: p.priceBuy,
      count: p.count ?? 0,
      sellInfo: p.sellInfo || '',
      buyLink: p.buyLink || '',
      isPublished: p.isPublished,
      platformSellList: (p.platformSellList || []).map((pl) => ({
        platform: pl.platform,
        link: pl.link,
        priceSell: pl.priceSell,
        countSell: pl.countSell,
        isSell: pl.isSell,
      })),
    }));

    // ── 3. Read template structure ─────────────────────────────────────────────
    const arrayBuffer = await templateFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer' });

    const sheetNames = workbook.SheetNames;
    const templateData: Record<string, any[][]> = {};

    for (const sheetName of sheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      templateData[sheetName] = rows;
    }

    // Show headers + up to 2 existing sample rows so DeepSeek understands the format
    const templateDescription = sheetNames
      .map((name) => {
        const rows = templateData[name];
        const header = rows[0] || [];
        const sampleRows = rows.slice(1, 3);
        return `Sheet "${name}":\n  Headers: ${JSON.stringify(header)}\n  Example rows: ${JSON.stringify(sampleRows)}`;
      })
      .join('\n\n');

    // ── 3.1 Read optional conditions file structure ──────────────────────────
    let conditionsText = '';
    if (conditionsFile) {
      try {
        const condArrayBuffer = await conditionsFile.arrayBuffer();
        const condBuffer = Buffer.from(condArrayBuffer);
        const condWorkbook = XLSX.read(condBuffer, { type: 'buffer' });

        const condSheetNames = condWorkbook.SheetNames;
        const condSheetsData: string[] = [];
        for (const sheetName of condSheetNames) {
          const sheet = condWorkbook.Sheets[sheetName];
          const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

          // Filter out completely empty rows (rows where all cells are empty or whitespace)
          const cleanRows = rows.filter(row =>
            Array.isArray(row) && row.some(cell => cell !== null && cell !== undefined && String(cell).trim() !== '')
          );

          if (cleanRows.length > 0) {
            // Keep up to 1000 rows per sheet to ensure we capture all conditions/rules
            const slicedRows = cleanRows.slice(0, 1000);
            const sheetRowsText = slicedRows
              .map((row) => JSON.stringify(row))
              .join('\n');
            condSheetsData.push(`Sheet "${sheetName}":\n${sheetRowsText}`);
          }
        }
        conditionsText = condSheetsData.join('\n\n');
      } catch (condErr: any) {
        console.error('[excel-generate] Error parsing conditions file:', condErr);
        return NextResponse.json({ error: `Failed to parse conditions Excel file: ${condErr.message}` }, { status: 400 });
      }
    }

    // ── 4. Build the strict prompt ─────────────────────────────────────────────
    let prompt = `You are an Excel data mapping expert. You MUST fill one row per product using ONLY the data and mapping rules provided below. Do NOT invent, duplicate, or add any rows beyond the products listed.

TEMPLATE STRUCTURE:
${templateDescription}

GAME: ${gameName || 'Unknown'}

PRODUCTS DATA (${selectedProducts.length} product${selectedProducts.length > 1 ? 's' : ''} — produce EXACTLY ${selectedProducts.length} row${selectedProducts.length > 1 ? 's' : ''}):
${JSON.stringify(productSummaries, null, 2)}
`;

    if (conditionsText) {
      prompt += `
CONDITIONS & FIELD MAPPING RULES (You MUST strictly apply these rules, logic, and field translations to map or set values for the template fields):
${conditionsText}
`;
    }

    if (additionalInfo) {
      prompt += `
EXTRA INSTRUCTIONS / USER INPUT:
${additionalInfo}
`;
    }

    prompt += `
STRICT RULES:
- Output EXACTLY ${selectedProducts.length} row${selectedProducts.length > 1 ? 's' : ''} — one per product above, in the same order.
- Every value in the output rows MUST be determined by the product data above or the matching rules/translations from the CONDITIONS & FIELD MAPPING RULES (if provided). You can use any default/static values specified in the rules sheet for specific fields.
- If a column cannot be mapped from the product data or matching rules, leave that cell empty ("").
- Preserve the exact header names from the template.
- Return ONLY valid JSON, no markdown, no explanation.

Return this exact JSON structure:
{
  "sheets": {
    "<sheet_name>": {
      "headers": ["col1", "col2", ...],
      "rows": [
        ["val1", "val2", ...],
        ...
      ]
    }
  }
}`;

    if (!DEEPSEEK_API_KEY) {
      return NextResponse.json({ error: 'DeepSeek API key not configured.' }, { status: 500 });
    }

    const BATCH_SIZE = 5;
    const chunks: typeof productSummaries[] = [];
    for (let i = 0; i < productSummaries.length; i += BATCH_SIZE) {
      chunks.push(productSummaries.slice(i, i + BATCH_SIZE));
    }

    async function processChunk(chunk: typeof productSummaries, chunkIndex: number) {
      let prompt = `You are an Excel data mapping expert. You MUST fill one row per product using ONLY the data and mapping rules provided below. Do NOT invent, duplicate, or add any rows beyond the products listed.

TEMPLATE STRUCTURE:
${templateDescription}

GAME: ${gameName || 'Unknown'}

PRODUCTS DATA (${chunk.length} product${chunk.length > 1 ? 's' : ''} — produce EXACTLY ${chunk.length} row${chunk.length > 1 ? 's' : ''}):
${JSON.stringify(chunk, null, 2)}
`;

      if (conditionsText) {
        prompt += `
VALIDATION & FIELD MAPPING RULES (From Conditions Excel File):
Each row in the rules below defines constraints for a column in the template:
- "Field Name": Matches the column name in the template.
- "Required": If "Yes", you must provide a value if it can be found or derived.
- "Data Type": Expected format (string, numeric, select, url, etc.).
- "Allowed Values": 
  * If a list of options is given (e.g., "Yes, No", "PC, PlayStation, XBOX"), select the EXACT matching option (case-sensitive, e.g. "Yes").
  * If ranges are given (e.g., "0-5K, 5K-10K, 10K-50K, 50K+" or "0-5M, 5M-50M, 50M-100M, 100M+"), parse the numeric value from the product details (e.g., Silver/Credits, Gold, Bonds, Personal Rating) and select the corresponding range option.
  * (Note: in World of Tanks, the column "Silver" refers to "Credits" or "Silver credits" in the product data).
  * If formatting instructions are given (e.g. for Credentials: "Format: email,emailPassword,login,gamePassword,comment"), construct the value strictly following that format (comma-separated fields, e.g. "user@test.com,mailpass,userlogin,gamepass,mycomment"). If optional parts are missing, leave them empty between commas.
- "Min Value" / "Max Value" / "Multiple Selection": Adhere to these bounds and settings.

Rules list:
${conditionsText}
`;
      }

      if (additionalInfo) {
        prompt += `
EXTRA INSTRUCTIONS / USER INPUT:
${additionalInfo}
`;
      }

      prompt += `
STRICT RULES:
- Output EXACTLY ${chunk.length} row${chunk.length > 1 ? 's' : ''} — one per product above, in the same order.
- Every value in the output rows MUST be determined by the product data above or the matching rules/translations from the VALIDATION & FIELD MAPPING RULES (if provided). You can use any default/static values specified in the rules sheet for specific fields.
- If a column cannot be mapped from the product data or matching rules, leave that cell empty ("").
- If the validation sheet specifies allowed values for a field (such as ranges "0-5K", "5K-10K" or select values "Yes", "No", "PC"), you MUST pick one of the allowed values exactly. DO NOT output raw numbers/values for fields that require a select option.
- Preserve the exact header names from the template.
- Return ONLY valid JSON, no markdown, no explanation.

Return this exact JSON structure:
{
  "sheets": {
    "<sheet_name>": {
      "headers": ["col1", "col2", ...],
      "rows": [
        ["val1", "val2", ...],
        ...
      ]
    }
  }
}`;

      const deepseekRes = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content:
                'You are a strict Excel data mapper. You map raw product details to template columns using rules from the validation/conditions Excel sheet (if provided). You must parse numbers, map numeric values to correct select options or ranges, format credentials as specified, and strictly output valid JSON only without markdown.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          max_tokens: 4096,
          temperature: 0,
        }),
      });

      if (!deepseekRes.ok) {
        const errData = await deepseekRes.json().catch(() => ({}));
        throw new Error(
          `DeepSeek API request failed for batch ${chunkIndex + 1}: ${errData?.error?.message || deepseekRes.statusText
          }`
        );
      }

      const deepseekData = await deepseekRes.json();
      const rawContent = deepseekData.choices?.[0]?.message?.content || '';

      let parsedChunkData: { sheets: Record<string, { headers: string[]; rows: any[][] }> };
      try {
        const cleaned = rawContent
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```\s*$/, '')
          .trim();
        parsedChunkData = JSON.parse(cleaned);
      } catch (parseErr) {
        throw new Error(
          `Failed to parse DeepSeek response as JSON for batch ${chunkIndex + 1}. Raw content: ${rawContent.slice(
            0,
            500
          )}`
        );
      }

      // Safety clamp — strip extra rows beyond products in this chunk
      for (const sheetName of sheetNames) {
        const sheetData = parsedChunkData.sheets?.[sheetName];
        if (sheetData?.rows && sheetData.rows.length > chunk.length) {
          console.warn(
            `[excel-generate] Batch ${chunkIndex + 1}: DeepSeek returned ${sheetData.rows.length} rows for sheet "${sheetName}" but only ${chunk.length} products were in this batch. Trimming.`
          );
          sheetData.rows = sheetData.rows.slice(0, chunk.length);
        }
      }

      return parsedChunkData;
    }

    const chunkResults: { sheets: Record<string, { headers: string[]; rows: any[][] }> }[] = [];
    const concurrency = 3; // run up to 3 batches in parallel
    for (let i = 0; i < chunks.length; i += concurrency) {
      const batch = chunks.slice(i, i + concurrency);
      const batchPromises = batch.map((chunk, index) => {
        const globalIndex = i + index;
        return processChunk(chunk, globalIndex);
      });
      try {
        const batchResults = await Promise.all(batchPromises);
        chunkResults.push(...batchResults);
      } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
      }
    }

    // Merge results from all chunks
    const generatedData: { sheets: Record<string, { headers: string[]; rows: any[][] }> } = { sheets: {} };
    for (const chunkResult of chunkResults) {
      if (!chunkResult.sheets) continue;
      for (const sheetName of Object.keys(chunkResult.sheets)) {
        const chunkSheet = chunkResult.sheets[sheetName];
        if (!chunkSheet) continue;
        if (!generatedData.sheets[sheetName]) {
          generatedData.sheets[sheetName] = {
            headers: chunkSheet.headers || templateData[sheetName]?.[0] || [],
            rows: [],
          };
        }
        if (Array.isArray(chunkSheet.rows)) {
          generatedData.sheets[sheetName].rows.push(...chunkSheet.rows);
        }
      }
    }

    // ── 8. Build the output workbook ──────────────────────────────────────────
    const newWorkbook = XLSX.utils.book_new();

    for (const sheetName of sheetNames) {
      const sheetData = generatedData.sheets?.[sheetName];

      if (sheetData?.headers && sheetData?.rows) {
        const allRows = [sheetData.headers, ...sheetData.rows];
        const newSheet = XLSX.utils.aoa_to_sheet(allRows);
        XLSX.utils.book_append_sheet(newWorkbook, newSheet, sheetName);
      } else {
        // Fallback: keep original sheet unchanged
        const originalSheet = workbook.Sheets[sheetName];
        XLSX.utils.book_append_sheet(newWorkbook, originalSheet, sheetName);
      }
    }

    const outputBuffer = XLSX.write(newWorkbook, { type: 'buffer', bookType: 'xlsx' });

    const gameSlug = (gameName || 'generated').toLowerCase().replace(/\s+/g, '-');
    const fileName = `${gameSlug}-accounts-${Date.now()}.xlsx`;

    return new NextResponse(outputBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (err: any) {
    console.error('[excel-generate] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error.' },
      { status: 500 }
    );
  }
}
