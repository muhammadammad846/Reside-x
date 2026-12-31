import { NextResponse } from 'next/server';
import { ApiError, handleError } from '@/lib/http';
import { queryAll, transaction } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { assertOwnsProperty } from '@/lib/ownership';
import { MAX_PHOTOS, deletePhotoFiles, photoUrl, savePhoto, syncCover } from '@/lib/photos';

export async function GET(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const id = Number((await context.params).id);
    await assertOwnsProperty(user, id);
    const rows = await queryAll(`SELECT id, file FROM property_photos WHERE property_id = ? ORDER BY position`, [id]);
    return NextResponse.json({ photos: rows.map((row) => ({ id: row.id, url: photoUrl(row.file) })), max: MAX_PHOTOS });
  } catch (error) {
    return handleError(error, 'Failed to load photos.');
  }
}

// The request body is the photo itself, one per request.
export async function POST(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  let file;
  try {
    const id = Number((await context.params).id);
    await assertOwnsProperty(user, id);
    file = await savePhoto(request);
    const photo = await transaction((tx) => {
      const { count, last } = tx.one(
        `SELECT COUNT(*) AS count, COALESCE(MAX(position), 0) AS last FROM property_photos WHERE property_id = ?`,
        [id]
      );
      if (count >= MAX_PHOTOS) throw new ApiError(409, `A property can have at most ${MAX_PHOTOS} photos.`);
      const { lastInsertRowid } = tx.run(
        `INSERT INTO property_photos (property_id, file, position) VALUES (?, ?, ?)`,
        [id, file, last + 1]
      );
      syncCover(tx, id);
      return { id: lastInsertRowid, url: photoUrl(file) };
    });
    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    if (file) await deletePhotoFiles([file]);
    return handleError(error, 'Failed to save the photo.');
  }
}
