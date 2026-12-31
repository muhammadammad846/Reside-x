import { ApiError } from '@/lib/http';
import { queryOne } from '@/lib/db';

export async function assertOwnsProperty(user, propertyId) {
  const property = await queryOne(`SELECT host_id FROM properties WHERE id = ?`, [propertyId]);
  if (!property) throw new ApiError(404, 'Property not found.');
  if (property.host_id !== user.id) throw new ApiError(403, 'You can only manage your own properties.');
}
