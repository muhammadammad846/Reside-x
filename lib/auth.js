import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';

export const COOKIE_NAME = 'residex_token';

function getSecretKey() {
  const secret = process.env.JWT_SECRET || 'residex-dev-fallback-secret-key-2026';
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export async function signToken(user) {
  return new SignJWT({
    sub: String(user.id),
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch {
    return null;
  }
}

export function setAuthCookie(response, token) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

export function clearAuthCookie(response) {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function getSessionUser(request) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload?.sub) return null;

  const user = await queryOne(
    `SELECT id, name, email, role, status, avatar, created_at FROM users WHERE id = ?`,
    [Number(payload.sub)]
  );
  if (!user || user.status === 'Suspended') return null;

  return user;
}

export async function requireAuth(request, allowedRoles = []) {
  const user = await getSessionUser(request);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'Authentication required. Please sign in.' }, { status: 401 }),
    };
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: 'You do not have permission for this action.' }, { status: 403 }),
    };
  }

  return { user, errorResponse: null };
}
