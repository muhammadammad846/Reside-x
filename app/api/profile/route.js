import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { newPassword as newPasswordSchema } from '@/lib/validation';
import { requireAuth, hashPassword, verifyPassword, signToken, setAuthCookie } from '@/lib/auth';
import { queryOne, runQuery, getInitials } from '@/lib/db';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().max(200).optional(),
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
      const check = newPasswordSchema.safeParse(newPassword);
      if (!check.success) {
        return NextResponse.json({ error: check.error.issues[0].message }, { status: 400 });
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
      await runQuery(`UPDATE users SET name = ?, avatar = ?, password_hash = ?, token_version = token_version + 1 WHERE id = ?`, [
        name,
        avatar,
        newHash,
        user.id,
      ]);
    } else {
      await runQuery(`UPDATE users SET name = ?, avatar = ? WHERE id = ?`, [name, avatar, user.id]);
    }

    const updated = await queryOne(
      `SELECT id, name, email, role, status, avatar, created_at, token_version FROM users WHERE id = ?`,
      [user.id]
    );
    const { token_version, ...safeUser } = updated;
    // Keeps this session signed in after a password change ends the others.
    return setAuthCookie(NextResponse.json({ user: safeUser }), await signToken(updated));
  } catch (error) {
    return handleError(error, 'Failed to update profile.');
  }
}
