import { NextResponse } from 'next/server';
import { queryAll } from '@/lib/db';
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

export async function GET(request) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const rows = await queryAll(
      `SELECT
         p.*,
         COALESCE(COUNT(CASE WHEN b.status != 'Cancelled' AND b.status != 'Declined' THEN 1 END), 0) AS bookings,
         COALESCE(SUM(CASE WHEN b.status = 'Confirmed' THEN b.total_price ELSE 0 END), 0) AS earnings,
         COALESCE(SUM(CASE WHEN b.status = 'Pending' THEN b.total_price ELSE 0 END), 0) AS pending_earnings
       FROM properties p
       LEFT JOIN bookings b ON p.id = b.property_id
       WHERE p.host_id = ?
       GROUP BY p.id
       ORDER BY p.id DESC`,
      [user.id]
    );

    const properties = rows.map((p) => ({
      ...p,
      amenities: parseAmenitiesField(p.amenities),
    }));

    const pendingPayout = properties.reduce((sum, p) => sum + Number(p.pending_earnings || 0), 0);
    const totalEarnings = properties.reduce((sum, p) => sum + Number(p.earnings || 0), 0);

    return NextResponse.json({
      properties,
      summary: {
        totalEarnings,
        pendingPayout,
        totalBookings: properties.reduce((sum, p) => sum + Number(p.bookings || 0), 0),
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to load host properties.' }, { status: 500 });
  }
}
