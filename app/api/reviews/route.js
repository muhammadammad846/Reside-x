import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryAll, queryOne, runQuery, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const createReviewSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Please write at least 5 characters for your review.'),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const propertyId = Number(searchParams.get('propertyId'));
    if (!propertyId) {
      return NextResponse.json({ error: 'propertyId is required.' }, { status: 400 });
    }

    const reviews = await queryAll(
      `SELECT r.id, r.property_id, r.rating, r.comment, r.created_at, u.name AS guest_name, u.avatar AS guest_avatar
       FROM reviews r
       JOIN users u ON r.guest_id = u.id
       WHERE r.property_id = ?
       ORDER BY r.id DESC`,
      [propertyId]
    );

    return NextResponse.json({ reviews });
  } catch {
    return NextResponse.json({ error: 'Failed to load reviews.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireAuth(request, ['guest']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid review.' }, { status: 400 });
    }

    const { propertyId, rating, comment } = parsed.data;
    const property = await queryOne(`SELECT id, title FROM properties WHERE id = ?`, [propertyId]);
    if (!property) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }

    await runQuery(
      `INSERT INTO reviews (property_id, guest_id, rating, comment) VALUES (?, ?, ?, ?)`,
      [propertyId, user.id, rating, comment]
    );

    const stats = await queryOne(
      `SELECT ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS total FROM reviews WHERE property_id = ?`,
      [propertyId]
    );

    await runQuery(
      `UPDATE properties SET rating = ?, reviews_count = ? WHERE id = ?`,
      [stats?.avg_rating || rating, stats?.total || 1, propertyId]
    );

    await logActivity('⭐', `${user.name} left a ${rating}-star review on "${property.title}"`, 'review');

    return NextResponse.json(
      { ok: true, rating: stats?.avg_rating || rating, reviews: stats?.total || 1 },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Failed to submit review.' }, { status: 500 });
  }
}
