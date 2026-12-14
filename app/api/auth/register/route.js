import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOne, runQuery, logActivity, getInitials } from '@/lib/db';
import { hashPassword, signToken, setAuthCookie } from '@/lib/auth';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  role: z.enum(['guest', 'host'], { errorMap: () => ({ message: 'Please choose Guest or Host.' }) }),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' }, { status: 400 });
    }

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
    return NextResponse.json({ error: 'Failed to create account.' }, { status: 500 });
  }
}
