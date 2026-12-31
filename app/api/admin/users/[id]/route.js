import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { queryOne, runQuery, logActivity } from '@/lib/db';
import { deletePhotoFiles, photoFilesOfHost } from '@/lib/photos';
import { requireAuth } from '@/lib/auth';

const updateUserSchema = z.object({
  status: z.enum(['Active', 'Suspended', 'Flagged']),
});

export async function PATCH(request, context) {
  const params = await context.params;
  const { user: admin, errorResponse } = await requireAuth(request, ['admin']);
  if (errorResponse) return errorResponse;

  const id = Number(params.id);
  if (id === admin.id) {
    return NextResponse.json({ error: 'You cannot change your own admin status.' }, { status: 400 });
  }

  const target = await queryOne(`SELECT id, name, role, status FROM users WHERE id = ?`, [id]);
  if (!target) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    await runQuery(`UPDATE users SET status = ? WHERE id = ?`, [parsed.data.status, id]);
    await logActivity(
      parsed.data.status === 'Active' ? '✅' : '🚨',
      `Admin set ${target.role} ${target.name} status to ${parsed.data.status}`,
      parsed.data.status === 'Active' ? 'system' : 'alert'
    );

    return NextResponse.json({ id, status: parsed.data.status });
  } catch (error) {
    return handleError(error, 'Failed to update user.');
  }
}

export async function DELETE(request, context) {
  const params = await context.params;
  const { user: admin, errorResponse } = await requireAuth(request, ['admin']);
  if (errorResponse) return errorResponse;

  const id = Number(params.id);
  if (id === admin.id) {
    return NextResponse.json({ error: 'You cannot remove your own admin account.' }, { status: 400 });
  }

  const target = await queryOne(`SELECT id, name, role FROM users WHERE id = ?`, [id]);
  if (!target) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  const files = await photoFilesOfHost(id);
  await runQuery(`DELETE FROM users WHERE id = ?`, [id]);
  await deletePhotoFiles(files);
  await logActivity('🗑️', `Admin removed ${target.role} ${target.name} from the platform`, 'alert');

  return NextResponse.json({ ok: true });
}
