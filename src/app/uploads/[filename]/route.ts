import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> | { filename: string } }
) {
  // Resolve params as Promise (Next.js 15+ convention)
  const resolvedParams = await params;
  const filename = resolvedParams.filename;

  const baseDir = process.env.APPDATA_DIR || process.cwd();
  
  // Resolve dynamic file path inside public/uploads relative to baseDir
  const filePath = path.join(baseDir, 'public', 'uploads', filename);

  if (!fs.existsSync(filePath)) {
    return new NextResponse('File not found', { status: 404 });
  }

  try {
    const fileBuffer = fs.readFileSync(filePath);
    
    // Resolve basic image content types
    const ext = path.extname(filename).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.png') contentType = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.gif') contentType = 'image/gif';
    else if (ext === '.webp') contentType = 'image/webp';
    else if (ext === '.svg') contentType = 'image/svg+xml';

    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('[Upload serving route] Failed to serve file:', err);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
