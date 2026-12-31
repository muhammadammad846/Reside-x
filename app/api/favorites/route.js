import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { z } from 'zod';
import { queryAll, queryOne, runQuery } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { parseAmenitiesField } from '@/lib/validation';

const toggleSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
});

export async function GET(request) {
  const { user, errorResponse } = await requireAuth(request, ['guest']);
  if (errorResponse) return errorResponse;

  const favorites = await queryAll(
    `SELECT
       p.id, p.title, p.location, p.description, p.amenities, p.cancellation_policy,
       p.price, p.type, p.beds, p.baths,
       p.guests, p.image, p.status, p.rating, p.reviews_count AS reviews,
       u.name AS host
     FROM favorites f
     JOIN properties p ON f.property_id = p.id
     JOIN users u ON p.host_id = u.id
     WHERE f.user_id = ?
     ORDER BY f.id DESC`,
    [user.id]
  );

  return NextResponse.json({
    favorites: favorites.map((p) => ({
      ...p,
      amenities: parseAmenitiesField(p.amenities),
      available: p.status === 'Active',
    })),
    favoriteIds: favorites.map((p) => p.id),
  });
}

export async function POST(request) {
  const { user, errorResponse } = await requireAuth(request, ['guest']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid propertyId is required.' }, { status: 400 });
    }

    const { propertyId } = parsed.data;
    const existing = await queryOne(
      `SELECT id FROM favorites WHERE user_id = ? AND property_id = ?`,
      [user.id, propertyId]
    );

    let saved = false;
    if (existing) {
      await runQuery(`DELETE FROM favorites WHERE id = ?`, [existing.id]);
      saved = false;
    } else {
      if (!(await queryOne(`SELECT id FROM properties WHERE id = ?`, [propertyId]))) {
        return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
      }
      await runQuery(`INSERT INTO favorites (user_id, property_id) VALUES (?, ?)`, [user.id, propertyId]);
      saved = true;
    }

    const rows = await queryAll(`SELECT property_id FROM favorites WHERE user_id = ?`, [user.id]);
    return NextResponse.json({
      saved,
      favoriteIds: rows.map((r) => r.property_id),
    });
  } catch (error) {
    return handleError(error, 'Failed to update saved properties.');
  }
}
