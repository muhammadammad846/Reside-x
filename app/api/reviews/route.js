import { NextResponse } from 'next/server';
import { ApiError, handleError } from '@/lib/http';
import { todayString } from '@/lib/config';
import { z } from 'zod';
import { queryAll, transaction, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const createReviewSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Please write at least 5 characters for your review.').max(2000),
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
  } catch (error) {
    return handleError(error, 'Failed to load reviews.');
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
    const result = await transaction(({ one, run }) => {
      const property = one(`SELECT id, title FROM properties WHERE id = ?`, [propertyId]);
      if (!property) throw new ApiError(404, 'Property not found.');

      const stay = one(
        `SELECT id FROM bookings WHERE property_id = ? AND guest_id = ? AND status = 'Confirmed' AND checkin <= ?`,
        [propertyId, user.id, todayString()]
      );
      if (!stay) throw new ApiError(403, 'You can review a property once your confirmed stay has started.');
      if (one(`SELECT id FROM reviews WHERE property_id = ? AND guest_id = ?`, [propertyId, user.id])) {
        throw new ApiError(409, 'You have already reviewed this property.');
      }

      run(`INSERT INTO reviews (property_id, guest_id, rating, comment) VALUES (?, ?, ?, ?)`, [
        propertyId, user.id, rating, comment,
      ]);
      const stats = one(
        `SELECT ROUND(AVG(rating), 1) AS average, COUNT(*) AS total FROM reviews WHERE property_id = ?`,
        [propertyId]
      );
      run(`UPDATE properties SET rating = ?, reviews_count = ? WHERE id = ?`, [stats.average, stats.total, propertyId]);
      return { title: property.title, ...stats };
    });

    await logActivity('⭐', `${user.name} left a ${rating}-star review on "${result.title}"`, 'review');
    return NextResponse.json({ ok: true, rating: result.average, reviews: result.total }, { status: 201 });
  } catch (error) {
    return handleError(error, 'Failed to submit review.');
  }
}
