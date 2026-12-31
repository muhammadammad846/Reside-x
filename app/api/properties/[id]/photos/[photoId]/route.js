import { NextResponse } from 'next/server';
import { ApiError, handleError } from '@/lib/http';
import { transaction } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { assertOwnsProperty } from '@/lib/ownership';
import { deletePhotoFiles, syncCover } from '@/lib/photos';

async function changePhoto(request, context, change) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const { id, photoId } = await context.params;
    const propertyId = Number(id);
    await assertOwnsProperty(user, propertyId);
    const photo = await transaction((tx) => {
      const found = tx.one(`SELECT id, file FROM property_photos WHERE id = ? AND property_id = ?`, [Number(photoId), propertyId]);
      if (!found) throw new ApiError(404, 'Photo not found.');
      change(tx, found, propertyId);
      syncCover(tx, propertyId);
      return found;
    });
    if (request.method === 'DELETE') await deletePhotoFiles([photo.file]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, 'Failed to update the photo.');
  }
}

export async function DELETE(request, context) {
  return changePhoto(request, context, (tx, photo) => tx.run(`DELETE FROM property_photos WHERE id = ?`, [photo.id]));
}

// Makes this photo the cover by moving it to the front.
export async function PATCH(request, context) {
  return changePhoto(request, context, (tx, photo, propertyId) =>
    tx.run(
      `UPDATE property_photos SET position = (SELECT MIN(position) - 1 FROM property_photos WHERE property_id = ?) WHERE id = ?`,
      [propertyId, photo.id]
    )
  );
}
