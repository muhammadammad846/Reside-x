import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { queryAll, queryOne } from '@/lib/db';

export const dynamic = 'force-dynamic';

const LIVE = `p.status = 'Active' AND u.status != 'Suspended'`;

// Homepage figures and quotes, all read from real listings and reviews.
export async function GET() {
  try {
    const listings = await queryAll(
      `SELECT p.location FROM properties p JOIN users u ON p.host_id = u.id WHERE ${LIVE}`
    );
    const cities = new Set(listings.map((row) => row.location.split(',')[0].trim().toLowerCase()));
    const reviewStats = await queryOne(
      `SELECT COUNT(*) AS total, ROUND(AVG(r.rating), 1) AS average
       FROM reviews r JOIN properties p ON r.property_id = p.id JOIN users u ON p.host_id = u.id
       WHERE ${LIVE}`
    );
    const reviews = await queryAll(
      `SELECT r.id, r.rating, r.comment, g.name AS guest_name, g.avatar AS guest_avatar, p.title AS property
       FROM reviews r JOIN properties p ON r.property_id = p.id
       JOIN users u ON p.host_id = u.id JOIN users g ON r.guest_id = g.id
       WHERE ${LIVE} AND r.rating >= 4
       ORDER BY r.id DESC LIMIT 3`
    );
    return NextResponse.json({
      stays: listings.length,
      cities: cities.size,
      reviewCount: reviewStats.total,
      averageRating: reviewStats.average,
      reviews,
    });
  } catch (error) {
    return handleError(error, 'Failed to load site statistics.');
  }
}
