import { NextResponse } from 'next/server';

/**
 * POST /api/platforms/g2g/ai-attributes
 * Body: { productTitle: string; productDescription?: string; attributeGroups: { groupId: string; groupName: string; options: { id: string; name: string }[] }[] }
 * Returns: { selections: { attribute_group_id: string; attribute_id: string }[] }
 */
export async function POST(request: Request) {
  try {
    const { productTitle, productDescription, attributeGroups } = await request.json();

    if (typeof productTitle !== 'string' || !productTitle.trim()) {
      return NextResponse.json({ error: 'productTitle is required.' }, { status: 400 });
    }
    if (!Array.isArray(attributeGroups) || attributeGroups.length === 0) {
      return NextResponse.json({ error: 'attributeGroups are required.' }, { status: 400 });
    }

    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'DeepSeek API key is not configured.' }, { status: 500 });
    }

    const groupsText = (attributeGroups as { groupId: string; groupName: string; options: { id: string; name: string }[] }[])
      .map(g => {
        const optList = g.options.map(o => `    - ID: "${o.id}" | Value: "${o.name}"`).join('\n');
        return `Group: "${g.groupName}" (groupId: "${g.groupId}")\n  Options:\n${optList}`;
      })
      .join('\n\n');

    const systemPrompt = `You are a G2G marketplace listing expert. 
Given a game account product title and description, pick the best matching attribute option for EACH attribute group provided.

Rules for picking attribute values:
1. If the attribute group has a list of Options under it, you MUST select the best matching option's ID and set it as "attribute_id".
2. If the attribute group has NO Options listed (meaning the options list is empty or not provided), this represents a custom text input field. In this case, you MUST extract the relevant custom value or details from the product title and description (e.g., if the group is "Primogem", extract the count or value mentioned like "12"; if the group is "Adventure Rank", extract the number/value like "1") and set it directly as the "attribute_id" string.

You MUST return a valid JSON array only — no explanation, no markdown, no code blocks.
Format: [{"attribute_group_id":"<groupId>","attribute_id":"<optionId_or_extractedValue>"}, ...]
Include one entry per group. If unsure or if no value is mentioned in the listing for a text field, set "attribute_id" to "".`;

    const userMessage = `Product Title: "${productTitle.trim()}"
${productDescription ? `Product Description: "${String(productDescription).slice(0, 500)}"` : ''}

Attribute Groups to fill:
${groupsText}

Return ONLY the JSON array with your selections.`;

    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'deepseek-chat',
        temperature: 0.1,
        max_tokens: 400,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json({ error: data?.error?.message || 'DeepSeek API error.' }, { status: response.status });
    }

    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return NextResponse.json({ error: 'DeepSeek returned empty response.' }, { status: 502 });
    }

    // Extract JSON array from response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Could not parse AI response as JSON array.' }, { status: 502 });
    }

    const selections = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(selections)) {
      return NextResponse.json({ error: 'AI response is not an array.' }, { status: 502 });
    }

    return NextResponse.json({ selections });
  } catch (error) {
    console.error('[G2G AI Attributes] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
