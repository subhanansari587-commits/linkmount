import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'linkmount_jwt_secret_must_be_configured_in_env';
const secretKey = new TextEncoder().encode(JWT_SECRET);

async function isAdminSessionValid(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get('admin_session')?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey);
    if (!payload?.id || !payload?.email) return false;
    return !payload.role || payload.role === 'admin';
  } catch {
    return false;
  }
}

async function isUserSessionValid(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get('user_session')?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return Boolean(payload?.id && payload?.email && payload?.role === 'user');
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Pass through static files and internal Next.js assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/uploads') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/icon.svg' ||
    pathname === '/apple-icon.png' ||
    pathname === '/apple-touch-icon.png'
  ) {
    return NextResponse.next();
  }

  // 2. Public Landing page "/"
  if (pathname === '/') {
    return NextResponse.next();
  }

  // 3. Error pages
  if (pathname === '/link-expired' || pathname === '/unauthorized') {
    return NextResponse.next();
  }

  // 4. Public APIs, Auth APIs, and Payment Webhooks
  if (
    pathname.startsWith('/api/public/') ||
    pathname.startsWith('/api/uploads/') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/webhooks/')
  ) {
    return NextResponse.next();
  }

  // 5. User auth pages (/login, /register)
  if (pathname === '/login' || pathname === '/register') {
    const loggedIn = await isUserSessionValid(request);
    if (loggedIn) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // 6. Protected Creator APIs (/api/user/**)
  if (pathname.startsWith('/api/user/')) {
    const loggedIn = await isUserSessionValid(request);
    if (!loggedIn) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // 7. Protected Creator Dashboard (/dashboard/**)
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    const loggedIn = await isUserSessionValid(request);
    if (!loggedIn) {
      const nextParam = encodeURIComponent(pathname + search);
      return NextResponse.redirect(new URL(`/login?next=${nextParam}`, request.url));
    }
    return NextResponse.next();
  }

  // 8. Admin login API
  if (pathname === '/api/admin/login') {
    return NextResponse.next();
  }

  // 9. Admin login page
  if (pathname === '/admin/login') {
    const loggedIn = await isAdminSessionValid(request);
    if (loggedIn) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return NextResponse.next();
  }

  // 10. Protected Admin APIs
  if (pathname.startsWith('/api/admin/')) {
    const loggedIn = await isAdminSessionValid(request);
    if (!loggedIn) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // 11. Protected Admin Pages
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const loggedIn = await isAdminSessionValid(request);
    if (!loggedIn) {
      const nextParam = encodeURIComponent(pathname + search);
      return NextResponse.redirect(new URL(`/admin/login?next=${nextParam}`, request.url));
    }
    return NextResponse.next();
  }

  // 12. Public profile page: only /p/<token> with non-empty token is allowed
  if (pathname.startsWith('/p/')) {
    const token = pathname.slice('/p/'.length).trim();
    if (token && !token.includes('/')) {
      return NextResponse.next();
    }
  }

  // 13. ANY other URL -> rewrite to /unauthorized (401)
  return NextResponse.rewrite(new URL('/unauthorized', request.url), {
    status: 401,
  });
}

export const middleware = proxy;

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
