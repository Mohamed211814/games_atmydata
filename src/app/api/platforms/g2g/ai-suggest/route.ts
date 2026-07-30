import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { productTitle, services } = await request.json();

    if (typeof productTitle !== 'string' || !productTitle.trim()) {
      return NextResponse.json({ error: 'productTitle is required.' }, { status: 400 });
    }
    if (!Array.isArray(services) || services.length === 0) {
      return NextResponse.json({ error: 'services list is required.' }, { status: 400 });
    }

    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'DeepSeek API key is not configured.' }, { status: 500 });
    }

    const serviceListText = (services as { id: string; name: string }[])
      .map((s) => `- ID: ${s.id} | Name: ${s.name}`)
      .join('\n');

    const systemPrompt = `You are a G2G marketplace category expert.
Given a game account listing title and a list of G2G service categories, pick the SINGLE best matching service category.
Respond with ONLY a JSON object in this exact format: {"serviceId": "<id>", "serviceName": "<name>"}
Do not add any explanation or extra text.`;

    const userMessage = `Product Title: "${productTitle.trim()}"

Available G2G Services:
${serviceListText}

Pick the best matching service for this product.`;

    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        temperature: 0.1,
        max_tokens: 100,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'DeepSeek API error.' },
        { status: response.status }
      );
    }

    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return NextResponse.json({ error: 'DeepSeek returned an empty response.' }, { status: 502 });
    }

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Could not parse AI response as JSON.' }, { status: 502 });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.serviceId || !parsed.serviceName) {
      return NextResponse.json({ error: 'AI response missing serviceId or serviceName.' }, { status: 502 });
    }

    return NextResponse.json({
      serviceId: String(parsed.serviceId),
      serviceName: String(parsed.serviceName),
    });
  } catch (error) {
    console.error('[G2G AI Suggest] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
