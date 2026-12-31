import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, handleError } from '@/lib/http';
import { queryAll, transaction } from '@/lib/db';
import { assertOwnsProperty } from '@/lib/ownership';
import { requireAuth } from '@/lib/auth';
import { todayString } from '@/lib/config';
import { nightsBetween } from '@/lib/dates';
import { isoDate } from '@/lib/validation';
import { hasBlockedOverlap, hasConfirmedOverlap } from '@/lib/bookings';

const blockSchema = z.object({
  start: isoDate('Please choose a valid first date.'),
  end: isoDate('Please choose a valid last date.'),
  note: z.string().trim().max(100, 'Please keep the note under 100 characters.').optional().default(''),
});

export async function GET(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const id = Number((await context.params).id);
    await assertOwnsProperty(user, id);
    const today = todayString();
    const blocks = await queryAll(
      `SELECT id, start_date AS start, end_date AS "end", note FROM blocked_dates
       WHERE property_id = ? AND end_date > ? ORDER BY start_date`,
      [id, today]
    );
    const bookings = await queryAll(
      `SELECT b.id, b.checkin AS start, b.checkout AS "end", u.name AS guest
       FROM bookings b JOIN users u ON b.guest_id = u.id
       WHERE b.property_id = ? AND b.status = 'Confirmed' AND b.checkout > ? ORDER BY b.checkin`,
      [id, today]
    );
    return NextResponse.json({ blocks, bookings });
  } catch (error) {
    return handleError(error, 'Failed to load the calendar.');
  }
}

export async function POST(request, context) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const id = Number((await context.params).id);
    await assertOwnsProperty(user, id);
    const parsed = blockSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);

    const { start, end, note } = parsed.data;
    const nights = nightsBetween(start, end);
    if (nights < 1) throw new ApiError(400, 'The last date must be after the first.');
    if (nights > 365) throw new ApiError(400, 'You can block at most 365 nights at once.');
    if (start < todayString()) throw new ApiError(400, 'You cannot block dates in the past.');

    const block = await transaction(({ one, run }) => {
      const range = { propertyId: id, checkin: start, checkout: end };
      if (hasConfirmedOverlap(one, range)) throw new ApiError(409, 'A confirmed booking already covers some of these dates.');
      if (hasBlockedOverlap(one, range)) throw new ApiError(409, 'Some of these dates are already blocked.');
      const { lastInsertRowid } = run(
        `INSERT INTO blocked_dates (property_id, start_date, end_date, note) VALUES (?, ?, ?, ?)`,
        [id, start, end, note]
      );
      return { id: lastInsertRowid, start, end, note };
    });
    return NextResponse.json({ block }, { status: 201 });
  } catch (error) {
    return handleError(error, 'Failed to block these dates.');
  }
}
