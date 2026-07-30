import { NextResponse } from 'next/server';
import { readData, writeData } from '@/lib/db';
import { PlatformConfig } from '@/types';

export async function GET() {
  try {
    const data = readData();
    const configs = data.platformConfigs || [];
    return NextResponse.json(configs);
  } catch (error) {
    console.error('GET platforms error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, name, apiKey, secretKey, userId } = body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json({ error: 'Platform name is required' }, { status: 400 });
    }
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
      return NextResponse.json({ error: 'API key is required' }, { status: 400 });
    }
    const nameLower = name.toLowerCase();
    const isPlayhubOrU7 = nameLower === 'playhub' || nameLower === 'u7pay' || nameLower === 'u7buy';
    if (!isPlayhubOrU7 && (!secretKey || typeof secretKey !== 'string' || secretKey.trim() === '')) {
      return NextResponse.json({ error: 'Secret key is required' }, { status: 400 });
    }

    const data = readData();
    if (!data.platformConfigs) {
      data.platformConfigs = [];
    }

    const cleanedName = name.trim();
    const cleanedApiKey = apiKey.trim();
    const cleanedSecretKey = secretKey ? secretKey.trim() : '';
    const cleanedUserId = userId ? String(userId).trim() : undefined;

    console.log(`[Platforms API] Saving config for platform "${cleanedName}" (id: ${id || 'new'}). API Key prefix: "${cleanedApiKey.substring(0, 4)}...", User ID: "${cleanedUserId || 'N/A'}"`);

    let savedConfig: PlatformConfig;

    if (id) {
      // Edit mode
      const idx = data.platformConfigs.findIndex(c => c.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Platform configuration not found' }, { status: 404 });
      }
      
      savedConfig = {
        id,
        name: cleanedName,
        apiKey: cleanedApiKey,
        secretKey: cleanedSecretKey,
        userId: cleanedUserId
      };
      data.platformConfigs[idx] = savedConfig;
    } else {
      // Create mode
      // Prevent duplicate configurations for the same platform name (case insensitive)
      const exists = data.platformConfigs.some(
        c => c.name.toLowerCase() === cleanedName.toLowerCase()
      );
      if (exists) {
        return NextResponse.json({ error: `Credentials for "${cleanedName}" already exist. Edit the existing configuration instead.` }, { status: 400 });
      }

      savedConfig = {
        id: Date.now(),
        name: cleanedName,
        apiKey: cleanedApiKey,
        secretKey: cleanedSecretKey,
        userId: cleanedUserId
      };
      data.platformConfigs.push(savedConfig);
    }

    writeData(data);
    console.log(`[Platforms API] Successfully saved configuration for platform "${savedConfig.name}". Config ID: ${savedConfig.id}`);
    return NextResponse.json(savedConfig);
  } catch (error) {
    console.error('POST platforms error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { id } = body;

    if (id === undefined || id === null) {
      return NextResponse.json({ error: 'Configuration ID is required for deletion' }, { status: 400 });
    }

    const data = readData();
    if (!data.platformConfigs) {
      data.platformConfigs = [];
    }

    const idx = data.platformConfigs.findIndex(c => c.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: 'Configuration not found' }, { status: 404 });
    }

    data.platformConfigs.splice(idx, 1);
    writeData(data);

    return NextResponse.json({ success: true, message: 'Platform credentials deleted successfully' });
  } catch (error) {
    console.error('DELETE platforms error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
