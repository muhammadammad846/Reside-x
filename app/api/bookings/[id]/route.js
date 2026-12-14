import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOne, runQuery, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const statusSchema = z.object({
  status: z.enum(['Confirmed', 'Declined', 'Cancelled']),
});

export async function PATCH(request, { params }) {
  const { user, errorResponse } = await requireAuth(request, ['guest', 'host', 'admin']);
  if (errorResponse) return errorResponse;

  const id = Number(params.id);
  const booking = await queryOne(
    `SELECT b.*, p.host_id, p.title AS property_title
     FROM bookings b
     JOIN properties p ON b.property_id = p.id
     WHERE b.id = ?`,
    [id]
  );

  if (!booking) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid booking status.' }, { status: 400 });
    }

    const nextStatus = parsed.data.status;

    if (user.role === 'guest') {
      if (booking.guest_id !== user.id || nextStatus !== 'Cancelled') {
        return NextResponse.json({ error: 'Guests can only cancel their own bookings.' }, { status: 403 });
      }
    } else if (user.role === 'host') {
      if (booking.host_id !== user.id || !['Confirmed', 'Declined'].includes(nextStatus)) {
        return NextResponse.json({ error: 'You can only accept or decline bookings for your own properties.' }, { status: 403 });
      }
    }

    await runQuery(`UPDATE bookings SET status = ? WHERE id = ?`, [nextStatus, id]);

    const icon = nextStatus === 'Confirmed' ? '✅' : nextStatus === 'Cancelled' ? '🚫' : '❌';
    await logActivity(
      icon,
      `Booking ${booking.booking_code} for "${booking.property_title}" marked as ${nextStatus}`,
      nextStatus === 'Confirmed' ? 'booking' : 'alert'
    );

    const updated = await queryOne(`SELECT * FROM bookings WHERE id = ?`, [id]);
    return NextResponse.json({ booking: updated });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update booking.' }, { status: 500 });
  }
}
