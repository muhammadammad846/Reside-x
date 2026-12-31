import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { verifyPassword, signToken, setAuthCookie } from '@/lib/auth';
import { DEMO_PASSWORDS, isDemoMode } from '@/lib/config';
import { assertUnderLimit, clearAttempts, clientIp, countAttempt } from '@/lib/rateLimit';

const WINDOW_MS = 15 * 60 * 1000;
// Compared when the email is unknown, so the response takes the same time either way.
const DUMMY_HASH = '$2a$12$zA2tRvCyJtGSYrPG5xRqxuVWdtU1gZUnwLKpdgLA36Oxn6BBB4lZm';

const loginSchema = z.object({
  email: z.string().trim().max(254).email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(200),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const emailKey = `login:email:${email}`;
    const ipKey = `login:ip:${clientIp(request)}`;
    assertUnderLimit(emailKey, 10);
    assertUnderLimit(ipKey, 50);

    const user = await queryOne(
      `SELECT id, name, email, password_hash, role, status, avatar, created_at, token_version FROM users WHERE email = ?`,
      [email]
    );

    const matches = await verifyPassword(parsed.data.password, user?.password_hash || DUMMY_HASH);
    const publicPassword = !isDemoMode() && DEMO_PASSWORDS.has(parsed.data.password);
    if (!user || !matches || publicPassword) {
      countAttempt(emailKey, WINDOW_MS);
      countAttempt(ipKey, WINDOW_MS);
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.status === 'Suspended') {
      return NextResponse.json(
        { error: 'Your account has been suspended. Please contact ResideX support.' },
        { status: 403 }
      );
    }

    clearAttempts(emailKey);
    const token = await signToken(user);
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      avatar: user.avatar,
      created_at: user.created_at,
    };

    const response = NextResponse.json({ user: safeUser });
    return setAuthCookie(response, token);
  } catch (error) {
    return handleError(error, 'Failed to sign in.');
  }
}
