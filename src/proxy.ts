import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Guards every page and API route.
//
// - Without APP_PASSWORD (default): only requests addressed to localhost are
//   served. The server also listens on 127.0.0.1 only (see package.json and
//   electron/main.js); the Host check additionally blocks DNS-rebinding tricks.
// - With APP_PASSWORD set in .env.local: any host is allowed, but every request
//   needs HTTP Basic auth (any username, that password). Use this only if you
//   deliberately expose the app on your network.
// - In both cases, state-changing requests coming from another website
//   (cross-origin POST/PUT/PATCH/DELETE) are rejected.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function hostnameOf(hostHeader: string | null): string {
  if (!hostHeader) return '';
  return hostHeader.startsWith('[')
    ? hostHeader.slice(0, hostHeader.indexOf(']') + 1).toLowerCase()
    : hostHeader.split(':')[0].toLowerCase();
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hasValidPassword(request: NextRequest, password: string): boolean {
  const header = request.headers.get('authorization') || '';
  if (!header.startsWith('Basic ')) return false;
  try {
    const decoded = atob(header.slice(6));
    const supplied = decoded.slice(decoded.indexOf(':') + 1);
    return safeEqual(supplied, password);
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const host = request.headers.get('host');
  const password = process.env.APP_PASSWORD;

  if (password) {
    if (!hasValidPassword(request, password)) {
      return new NextResponse('Authentication required', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="Game Management", charset="UTF-8"' },
      });
    }
  } else if (!LOCAL_HOSTS.has(hostnameOf(host))) {
    return new NextResponse('Forbidden: this app only accepts local requests. Set APP_PASSWORD to allow network access.', { status: 403 });
  }

  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const origin = request.headers.get('origin');
    if (origin) {
      let originHost = '';
      try { originHost = new URL(origin).host.toLowerCase(); } catch { /* invalid */ }
      if (originHost !== (host || '').toLowerCase()) {
        return new NextResponse('Forbidden: cross-origin request', { status: 403 });
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
