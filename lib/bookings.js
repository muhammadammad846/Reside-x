// True when a confirmed booking already covers any of these nights.
// Checking out the day another guest checks in is allowed.
export function hasConfirmedOverlap(one, { propertyId, checkin, checkout, ignoreBookingId = 0 }) {
  return Boolean(
    one(
      `SELECT id FROM bookings
       WHERE property_id = ? AND id != ? AND status = 'Confirmed'
         AND NOT (checkout <= ? OR checkin >= ?)`,
      [propertyId, ignoreBookingId, checkin, checkout]
    )
  );
}

// True when the host has blocked any of these nights.
export function hasBlockedOverlap(one, { propertyId, checkin, checkout }) {
  return Boolean(
    one(
      `SELECT id FROM blocked_dates WHERE property_id = ? AND start_date < ? AND end_date > ?`,
      [propertyId, checkout, checkin]
    )
  );
}
