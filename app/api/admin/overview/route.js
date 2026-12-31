import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { queryAll, queryOne } from '@/lib/db';
import { getChartData } from '@/lib/charts';
import { requireAuth } from '@/lib/auth';

export async function GET(request) {
  const { errorResponse } = await requireAuth(request, ['admin']);
  if (errorResponse) return errorResponse;

  try {
    const hosts = await queryAll(
      `SELECT
         u.id, u.name, u.email, u.status, u.avatar, u.created_at,
         COUNT(DISTINCT p.id) AS properties,
         COUNT(DISTINCT CASE WHEN b.status != 'Cancelled' AND b.status != 'Declined' THEN b.id END) AS bookings,
         COALESCE(SUM(CASE WHEN b.status = 'Confirmed' THEN b.total_price ELSE 0 END), 0) AS earnings,
         ROUND(AVG(CASE WHEN p.reviews_count > 0 THEN p.rating END), 1) AS rating
       FROM users u
       LEFT JOIN properties p ON u.id = p.host_id
       LEFT JOIN bookings b ON p.id = b.property_id
       WHERE u.role = 'host'
       GROUP BY u.id
       ORDER BY earnings DESC, u.id ASC`
    );

    const guests = await queryAll(
      `SELECT
         u.id, u.name, u.email, u.status, u.avatar, u.created_at,
         COUNT(DISTINCT b.id) AS bookings,
         COALESCE(SUM(CASE WHEN b.status = 'Confirmed' THEN b.total_price ELSE 0 END), 0) AS spent
       FROM users u
       LEFT JOIN bookings b ON u.id = b.guest_id
       WHERE u.role = 'guest'
       GROUP BY u.id
       ORDER BY u.id ASC`
    );

    const activities = await queryAll(
      `SELECT id, icon, text, type, created_at FROM activities ORDER BY id DESC LIMIT 30`
    );

    const bookingStats = await queryOne(
      `SELECT
         COUNT(*) AS totalBookings,
         COALESCE(SUM(CASE WHEN status = 'Confirmed' THEN total_price ELSE 0 END), 0) AS grossRevenue,
         COALESCE(ROUND(AVG(CASE WHEN status = 'Confirmed' THEN total_price END), 0), 0) AS avgBookingValue
       FROM bookings`
    );

    const propStats = await queryOne(
      `SELECT
         COUNT(*) AS totalProperties,
         COUNT(CASE WHEN status = 'Active' THEN 1 END) AS activeProperties
       FROM properties`
    );

    const charts = await getChartData();

    const totalProperties = Number(propStats?.totalProperties || 0);
    const activeProperties = Number(propStats?.activeProperties || 0);
    const grossRevenue = Number(bookingStats?.grossRevenue || 0);

    return NextResponse.json({
      hosts,
      guests,
      activities,
      charts,
      reports: {
        grossRevenue,
        commission: Math.round(grossRevenue * 0.12),
        totalBookings: Number(bookingStats?.totalBookings || 0),
        avgBookingValue: Number(bookingStats?.avgBookingValue || 0),
        totalProperties,
        availabilityRate: totalProperties > 0 ? Math.round((activeProperties / totalProperties) * 100) : 0,
      },
    });
  } catch (error) {
    return handleError(error, 'Failed to load admin overview.');
  }
}
