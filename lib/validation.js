import { z } from 'zod';

export const isoDate = (message) =>
  z.string().refine((value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, message);

// bcrypt only reads the first 72 bytes of a password.
export const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long.');

export const imageUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => value === '' || /^https:\/\/[^\s]+$/i.test(value), 'Image URL must start with https://');

export const amenitiesField = z.union([z.array(z.string().trim().max(60)).max(30), z.string().max(1000)]);

export function amenitiesToList(value) {
  const list = Array.isArray(value) ? value : String(value).split(',');
  return list.map((item) => item.trim()).filter(Boolean);
}

export function parseAmenitiesField(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
