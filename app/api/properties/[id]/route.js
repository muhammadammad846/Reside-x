import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { queryOne, runQuery, logActivity } from '@/lib/db';
import { deletePhotoFiles, photoFilesOfProperty } from '@/lib/photos';
import { requireAuth } from '@/lib/auth';
import { getPropertyDetails } from '@/lib/properties';
import { todayString } from '@/lib/config';
import { amenitiesField, amenitiesToList, imageUrl, parseAmenitiesField } from '@/lib/validation';

const updatePropertySchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(5000).optional(),
  amenities: amenitiesField.optional(),
  price: z.coerce.number().positive().max(100000).optional(),
  beds: z.coerce.number().int().min(1).max(100).optional(),
  baths: z.coerce.number().int().min(1).max(100).optional(),
  guests: z.coerce.number().int().min(1).max(100).optional(),
  type: z.string().trim().min(1).max(40).optional(),
  status: z.enum(['Active', 'Paused']).optional(),
  image: imageUrl.optional(),
});

export async function GET(_request, context) {
  const { id } = await context.params;
  const details = await getPropertyDetails(Number(id));
  if (!details) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  return NextResponse.json(details);
}

export async function PATCH(request, context) {
  const params = await context.params;
  const { user, errorResponse } = await requireAuth(request, ['host', 'admin']);
  if (errorResponse) return errorResponse;

  const id = Number(params.id);
  const existing = await queryOne(`SELECT * FROM properties WHERE id = ?`, [id]);
  if (!existing) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }
  if (user.role !== 'admin' && existing.host_id !== user.id) {
    return NextResponse.json({ error: 'You can only edit your own properties.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updatePropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' }, { status: 400 });
    }

    const d = parsed.data;
    let amenitiesJson = existing.amenities;
    if (d.amenities !== undefined) {
      amenitiesJson = JSON.stringify(amenitiesToList(d.amenities));
    }

    await runQuery(
      `UPDATE properties
       SET title = ?, location = ?, description = ?, amenities = ?, price = ?, beds = ?, baths = ?, guests = ?, type = ?, status = ?, image = ?
       WHERE id = ?`,
      [
        d.title ?? existing.title,
        d.location ?? existing.location,
        d.description ?? existing.description,
        amenitiesJson,
        d.price ?? existing.price,
        d.beds ?? existing.beds,
        d.baths ?? existing.baths,
        d.guests ?? existing.guests,
        d.type ?? existing.type,
        d.status ?? existing.status,
        d.image || existing.image,
        id,
      ]
    );

    const updated = await queryOne(`SELECT *, reviews_count AS reviews FROM properties WHERE id = ?`, [id]);
    return NextResponse.json({
      property: {
        ...updated,
        amenities: parseAmenitiesField(updated.amenities),
        available: updated.status === 'Active',
      },
    });
  } catch (error) {
    return handleError(error, 'Failed to update property.');
  }
}

export async function DELETE(request, context) {
  const params = await context.params;
  const { user, errorResponse } = await requireAuth(request, ['host', 'admin']);
  if (errorResponse) return errorResponse;

  const id = Number(params.id);
  const existing = await queryOne(`SELECT * FROM properties WHERE id = ?`, [id]);
  if (!existing) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }
  if (user.role !== 'admin' && existing.host_id !== user.id) {
    return NextResponse.json({ error: 'You can only delete your own properties.' }, { status: 403 });
  }

  const upcoming = await queryOne(
    `SELECT id FROM bookings WHERE property_id = ? AND status IN ('Pending', 'Confirmed') AND checkout > ?`,
    [id, todayString()]
  );
  if (upcoming) {
    return NextResponse.json(
      { error: 'This property has upcoming bookings. Pause the listing, or close those bookings first.' },
      { status: 409 }
    );
  }

  const files = await photoFilesOfProperty(id);
  await runQuery(`DELETE FROM properties WHERE id = ?`, [id]);
  await deletePhotoFiles(files);
  await logActivity('🗑️', `${user.name} removed property "${existing.title}"`, 'host');

  return NextResponse.json({ ok: true });
}
