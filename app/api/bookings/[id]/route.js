import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, handleError } from '@/lib/http';
import { transaction, logActivity } from '@/lib/db';
import { todayString } from '@/lib/config';
import { requireAuth } from '@/lib/auth';
import { hasBlockedOverlap, hasConfirmedOverlap } from '@/lib/bookings';

const statusSchema = z.object({
  status: z.enum(['Confirmed', 'Declined', 'Cancelled']),
});

function assertAllowed(user, booking, nextStatus) {
  if (user.role === 'guest') {
    if (booking.guest_id !== user.id || nextStatus !== 'Cancelled') {
      throw new ApiError(403, 'Guests can only cancel their own bookings.');
    }
    if (!['Pending', 'Confirmed'].includes(booking.status)) {
      throw new ApiError(409, 'This booking is already closed.');
    }
    if (booking.status === 'Confirmed' && booking.checkin <= todayString()) {
      throw new ApiError(409, 'This stay has already started, so it can no longer be cancelled here.');
    }
  } else if (user.role === 'host') {
    if (booking.host_id !== user.id || nextStatus === 'Cancelled') {
      throw new ApiError(403, 'You can only accept or decline bookings for your own properties.');
    }
    if (booking.status !== 'Pending') {
      throw new ApiError(409, `This booking is already ${booking.status.toLowerCase()}.`);
    }
    if (nextStatus === 'Confirmed' && booking.checkout <= todayString()) {
      throw new ApiError(409, 'These dates have already passed. Please decline this request.');
    }
  }
}

export async function PATCH(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['guest', 'host', 'admin']);
  if (errorResponse) return errorResponse;

  const id = Number((await context.params).id);

  try {
    const parsed = statusSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(400, 'Invalid booking status.');
    const nextStatus = parsed.data.status;

    const booking = await transaction(({ one, run }) => {
      const current = one(
        `SELECT b.*, p.host_id, p.title AS property_title
         FROM bookings b JOIN properties p ON b.property_id = p.id WHERE b.id = ?`,
        [id]
      );
      if (!current) throw new ApiError(404, 'Booking not found.');
      assertAllowed(user, current, nextStatus);

      if (
        nextStatus === 'Confirmed' &&
        hasConfirmedOverlap(one, {
          propertyId: current.property_id,
          checkin: current.checkin,
          checkout: current.checkout,
          ignoreBookingId: id,
        })
      ) {
        throw new ApiError(409, 'These dates overlap with another confirmed booking for this property.');
      }
      if (
        nextStatus === 'Confirmed' &&
        hasBlockedOverlap(one, { propertyId: current.property_id, checkin: current.checkin, checkout: current.checkout })
      ) {
        throw new ApiError(409, 'You blocked some of these dates. Remove the block first, or decline this request.');
      }

      run(`UPDATE bookings SET status = ? WHERE id = ?`, [nextStatus, id]);
      return current;
    });

    const icon = nextStatus === 'Confirmed' ? '✅' : nextStatus === 'Cancelled' ? '🚫' : '❌';
    await logActivity(
      icon,
      `Booking ${booking.booking_code} for "${booking.property_title}" marked as ${nextStatus}`,
      nextStatus === 'Confirmed' ? 'booking' : 'alert'
    );

    const { host_id, property_title, ...fields } = booking;
    return NextResponse.json({ booking: { ...fields, status: nextStatus } });
  } catch (error) {
    return handleError(error, 'Failed to update booking.');
  }
}
