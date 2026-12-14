import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryAll, queryOne, runQuery, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const createBookingSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  checkin: z.string().min(1, 'Check-in date is required.'),
  checkout: z.string().min(1, 'Check-out date is required.'),
  guests: z.coerce.number().int().min(1, 'At least 1 guest is required.'),
});

function calculateNights(checkin, checkout) {
  const start = new Date(checkin);
  const end = new Date(checkout);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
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
    return NextResponse.json({ error: 'Failed to load bookings.' }, { status: 500 });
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

    const property = await queryOne(`SELECT * FROM properties WHERE id = ?`, [propertyId]);
    if (!property) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }
    if (property.status !== 'Active') {
      return NextResponse.json({ error: 'This property is currently paused and unavailable.' }, { status: 400 });
    }
    if (guests > property.guests) {
      return NextResponse.json(
        { error: `Maximum allowed guests for this property is ${property.guests}.` },
        { status: 400 }
      );
    }

    // Check overlap with existing Confirmed bookings for the same property
    const conflict = await queryOne(
      `SELECT id FROM bookings
       WHERE property_id = ? AND status = 'Confirmed'
         AND NOT (checkout <= ? OR checkin >= ?)`,
      [propertyId, checkin, checkout]
    );
    if (conflict) {
      return NextResponse.json(
        { error: 'Selected dates overlap with an existing confirmed reservation. Please choose different dates.' },
        { status: 409 }
      );
    }

    const totalPrice = nights * Number(property.price);
    const code = `BK-${Math.floor(100 + Math.random() * 900)}${Date.now().toString().slice(-2)}`;

    const result = await runQuery(
      `INSERT INTO bookings (booking_code, property_id, guest_id, checkin, checkout, guests_count, nights, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [code, propertyId, user.id, checkin, checkout, guests, nights, totalPrice]
    );

    const created = await queryOne(
      `SELECT b.*, p.title AS property, p.location, p.image
       FROM bookings b JOIN properties p ON b.property_id = p.id
       WHERE b.id = ?`,
      [result.lastInsertRowid]
    );

    await logActivity(
      '📅',
      `${user.name} requested booking for "${property.title}" (${checkin} to ${checkout})`,
      'booking'
    );

    return NextResponse.json({ booking: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to submit booking.' }, { status: 500 });
  }
}
