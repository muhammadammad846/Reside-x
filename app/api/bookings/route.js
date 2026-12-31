import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { ApiError, handleError } from '@/lib/http';
import { todayString } from '@/lib/config';
import { isoDate } from '@/lib/validation';
import { hasBlockedOverlap, hasConfirmedOverlap } from '@/lib/bookings';
import { z } from 'zod';
import { queryAll, transaction, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const MAX_NIGHTS = 90;

const createBookingSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  checkin: isoDate('Please choose a valid check-in date.'),
  checkout: isoDate('Please choose a valid check-out date.'),
  guests: z.coerce.number().int().min(1, 'At least 1 guest is required.'),
});

function calculateNights(checkin, checkout) {
  return Math.round((Date.parse(checkout) - Date.parse(checkin)) / (1000 * 60 * 60 * 24));
}

export async function GET(request) {
  const { user, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    let rows = [];
    if (user.role === 'guest') {
      rows = await queryAll(
        `SELECT
           b.id, b.booking_code, b.property_id, b.checkin, b.checkout,
           b.guests_count, b.nights, b.total_price, b.status, b.created_at,
           p.title AS property, p.location, p.image
         FROM bookings b
         JOIN properties p ON b.property_id = p.id
         WHERE b.guest_id = ?
         ORDER BY b.id DESC`,
        [user.id]
      );
    } else if (user.role === 'host') {
      rows = await queryAll(
        `SELECT
           b.id, b.booking_code, b.property_id, b.checkin, b.checkout,
           b.guests_count, b.nights, b.total_price, b.status, b.created_at,
           p.title AS property, p.location,
           g.name AS guest_name, g.email AS guest_email
         FROM bookings b
         JOIN properties p ON b.property_id = p.id
         JOIN users g ON b.guest_id = g.id
         WHERE p.host_id = ?
         ORDER BY b.id DESC`,
        [user.id]
      );
    } else {
      rows = await queryAll(
        `SELECT
           b.*, p.title AS property, g.name AS guest_name
         FROM bookings b
         JOIN properties p ON b.property_id = p.id
         JOIN users g ON b.guest_id = g.id
         ORDER BY b.id DESC`
      );
    }

    return NextResponse.json({ bookings: rows });
  } catch (error) {
    return handleError(error, 'Failed to load bookings.');
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireAuth(request, ['guest']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid booking data.' }, { status: 400 });
    }

    const { propertyId, checkin, checkout, guests } = parsed.data;
    const nights = calculateNights(checkin, checkout);
    if (nights < 1) {
      return NextResponse.json({ error: 'Check-out date must be at least 1 day after Check-in.' }, { status: 400 });
    }

    if (nights > MAX_NIGHTS) {
      return NextResponse.json({ error: `A booking can be at most ${MAX_NIGHTS} nights.` }, { status: 400 });
    }
    if (checkin < todayString()) {
      return NextResponse.json({ error: 'Check-in date cannot be in the past.' }, { status: 400 });
    }

    const created = await transaction(({ one, run }) => {
      const property = one(
        `SELECT p.*, u.status AS host_status FROM properties p JOIN users u ON p.host_id = u.id WHERE p.id = ?`,
        [propertyId]
      );
      if (!property) throw new ApiError(404, 'Property not found.');
      if (property.status !== 'Active' || property.host_status === 'Suspended') {
        throw new ApiError(400, 'This property is currently paused and unavailable.');
      }
      if (guests > property.guests) {
        throw new ApiError(400, `Maximum allowed guests for this property is ${property.guests}.`);
      }
      if (hasConfirmedOverlap(one, { propertyId, checkin, checkout })) {
        throw new ApiError(409, 'Selected dates overlap with an existing confirmed reservation. Please choose different dates.');
      }
      if (hasBlockedOverlap(one, { propertyId, checkin, checkout })) {
        throw new ApiError(409, 'The host is not taking bookings on some of these dates. Please choose different dates.');
      }

      const { lastInsertRowid } = run(
        `INSERT INTO bookings (booking_code, property_id, guest_id, checkin, checkout, guests_count, nights, total_price, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
        [
          `BK-${randomBytes(4).toString('hex').toUpperCase()}`,
          propertyId, user.id, checkin, checkout, guests, nights,
          Math.round(nights * property.price * 100) / 100,
        ]
      );
      return one(
        `SELECT b.*, p.title AS property, p.location, p.image
         FROM bookings b JOIN properties p ON b.property_id = p.id WHERE b.id = ?`,
        [lastInsertRowid]
      );
    });

    await logActivity(
      '📅',
      `${user.name} requested booking for "${created.property}" (${checkin} to ${checkout})`,
      'booking'
    );

    return NextResponse.json({ booking: created }, { status: 201 });
  } catch (error) {
    return handleError(error, 'Failed to submit booking.');
  }
}
