import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryAll, queryOne, runQuery, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

function parseAmenitiesField(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const updatePropertySchema = z.object({
  title: z.string().trim().min(2).optional(),
  location: z.string().trim().min(2).optional(),
  description: z.string().trim().optional(),
  amenities: z.union([z.array(z.string()), z.string()]).optional(),
  price: z.coerce.number().positive().optional(),
  beds: z.coerce.number().int().min(1).optional(),
  baths: z.coerce.number().int().min(1).optional(),
  guests: z.coerce.number().int().min(1).optional(),
  type: z.string().trim().min(1).optional(),
  status: z.enum(['Active', 'Paused']).optional(),
  image: z.string().trim().optional(),
});

export async function GET(_request, { params }) {
  const id = Number(params.id);
  const property = await queryOne(
    `SELECT p.*, p.reviews_count AS reviews, u.name AS host, u.avatar AS host_avatar
     FROM properties p
     JOIN users u ON p.host_id = u.id
     WHERE p.id = ?`,
    [id]
  );
  if (!property) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }

  const reviews = await queryAll(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS guest_name, u.avatar AS guest_avatar
     FROM reviews r
     JOIN users u ON r.guest_id = u.id
     WHERE r.property_id = ?
     ORDER BY r.id DESC`,
    [id]
  );

  const bookedDates = await queryAll(
    `SELECT checkin, checkout FROM bookings WHERE property_id = ? AND status = 'Confirmed' ORDER BY checkin ASC`,
    [id]
  );

  return NextResponse.json({
    property: {
      ...property,
      amenities: parseAmenitiesField(property.amenities),
      available: property.status === 'Active',
    },
    reviews,
    bookedDates,
  });
}

export async function PATCH(request, { params }) {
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
      const list = Array.isArray(d.amenities)
        ? d.amenities
        : String(d.amenities)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      amenitiesJson = JSON.stringify(list);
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
        d.image && d.image.startsWith('http') ? d.image : existing.image,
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
    return NextResponse.json({ error: 'Failed to update property.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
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

  await runQuery(`DELETE FROM properties WHERE id = ?`, [id]);
  await logActivity('🗑️', `${user.name} removed property "${existing.title}"`, 'host');

  return NextResponse.json({ ok: true });
}
