import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { verifyPassword, signToken, setAuthCookie } from '@/lib/auth';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await queryOne(
      `SELECT id, name, email, password_hash, role, status, avatar, created_at FROM users WHERE email = ?`,
      [email]
    );

    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.status === 'Suspended') {
      return NextResponse.json(
        { error: 'Your account has been suspended. Please contact ResideX support.' },
        { status: 403 }
      );
    }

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
    return NextResponse.json({ error: 'Failed to sign in.' }, { status: 500 });
  }
}
