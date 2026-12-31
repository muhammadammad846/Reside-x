import { queryAll, queryOne } from '@/lib/db';
import { todayString } from '@/lib/config';
import { photoFilesOfProperty, photoUrl } from '@/lib/photos';
import { parseAmenitiesField } from '@/lib/validation';

// Everything a visitor may see about one property, or null when it is not public.
export async function getPropertyDetails(id) {
  if (!Number.isInteger(id)) return null;
  const property = await queryOne(
    `SELECT p.*, p.reviews_count AS reviews, u.name AS host, u.avatar AS host_avatar
     FROM properties p JOIN users u ON p.host_id = u.id
     WHERE p.id = ? AND u.status != 'Suspended'`,
    [id]
  );
  if (!property) return null;

  const reviews = await queryAll(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS guest_name, u.avatar AS guest_avatar
     FROM reviews r JOIN users u ON r.guest_id = u.id
     WHERE r.property_id = ? ORDER BY r.id DESC`,
    [id]
  );

  const files = await photoFilesOfProperty(id);

  // Visitors only learn that a night is taken, not whether it is a booking or a block.
  const today = todayString();
  const unavailable = await queryAll(
    `SELECT checkin AS start, checkout AS "end" FROM bookings
     WHERE property_id = ? AND status = 'Confirmed' AND checkout > ?
     UNION
     SELECT start_date, end_date FROM blocked_dates WHERE property_id = ? AND end_date > ?
     ORDER BY 1`,
    [id, today, id, today]
  );

  return {
    property: { ...property, amenities: parseAmenitiesField(property.amenities), available: property.status === 'Active' },
    photos: files.length > 0 ? files.map(photoUrl) : [property.image],
    // Plain copies: database rows cannot be passed to a client component.
    reviews: reviews.map((row) => ({ ...row })),
    unavailable: unavailable.map((row) => ({ ...row })),
  };
}
