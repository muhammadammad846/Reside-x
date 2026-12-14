import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, hashPassword, verifyPassword } from '@/lib/auth';
import { queryOne, runQuery, getInitials } from '@/lib/db';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function PATCH(request) {
  const { user, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' }, { status: 400 });
    }

    const { name, currentPassword, newPassword } = parsed.data;
    const avatar = getInitials(name);

    if (newPassword && newPassword.trim().length > 0) {
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'New password must be at least 6 characters.' }, { status: 400 });
      }
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required to set a new password.' }, { status: 400 });
      }
      const dbUser = await queryOne(`SELECT password_hash FROM users WHERE id = ?`, [user.id]);
      const ok = await verifyPassword(currentPassword, dbUser.password_hash);
      if (!ok) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      const newHash = await hashPassword(newPassword);
      await runQuery(`UPDATE users SET name = ?, avatar = ?, password_hash = ? WHERE id = ?`, [
        name,
        avatar,
        newHash,
        user.id,
      ]);
    } else {
      await runQuery(`UPDATE users SET name = ?, avatar = ? WHERE id = ?`, [name, avatar, user.id]);
    }

    const updated = await queryOne(
      `SELECT id, name, email, role, status, avatar, created_at FROM users WHERE id = ?`,
      [user.id]
    );
    return NextResponse.json({ user: updated });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}
