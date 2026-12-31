import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { queryOne, runQuery, logActivity, getInitials } from '@/lib/db';
import { newPassword } from '@/lib/validation';
import { assertUnderLimit, clientIp, countAttempt } from '@/lib/rateLimit';
import { hashPassword, signToken, setAuthCookie } from '@/lib/auth';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  email: z.string().trim().max(254).email('Please enter a valid email address.'),
  password: newPassword,
  role: z.enum(['guest', 'host'], { error: 'Please choose Guest or Host.' }),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' }, { status: 400 });
    }

    const ipKey = `register:ip:${clientIp(request)}`;
    assertUnderLimit(ipKey, 20);
    countAttempt(ipKey, 60 * 60 * 1000);

    const email = parsed.data.email.toLowerCase();
    const existing = await queryOne(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const avatar = getInitials(parsed.data.name);

    const result = await runQuery(
      `INSERT INTO users (name, email, password_hash, role, status, avatar) VALUES (?, ?, ?, ?, 'Active', ?)`,
      [parsed.data.name, email, passwordHash, parsed.data.role, avatar]
    );

    const newUser = await queryOne(
      `SELECT id, name, email, role, status, avatar, created_at FROM users WHERE id = ?`,
      [result.lastInsertRowid]
    );

    await logActivity(
      '👤',
      `New ${parsed.data.role} registration: ${parsed.data.name}`,
      'register'
    );

    const token = await signToken(newUser);
    const response = NextResponse.json({ user: newUser }, { status: 201 });
    return setAuthCookie(response, token);
  } catch (error) {
    return handleError(error, 'Failed to create account.');
  }
}
