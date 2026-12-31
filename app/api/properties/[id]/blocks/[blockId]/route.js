import { NextResponse } from 'next/server';
import { runQuery } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function DELETE(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  const { id, blockId } = await context.params;
  const { changes } = await runQuery(
    `DELETE FROM blocked_dates
     WHERE id = ? AND property_id = (SELECT id FROM properties WHERE id = ? AND host_id = ?)`,
    [Number(blockId), Number(id), user.id]
  );
  if (changes === 0) return NextResponse.json({ error: 'Blocked dates not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
