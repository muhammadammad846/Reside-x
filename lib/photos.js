import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '@/lib/http';
import { DATA_DIR, queryAll } from '@/lib/db';

export const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';
export const MAX_PHOTOS = 8;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const FILE_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;

const filePath = (file) => path.join(/* turbopackIgnore: true */ DATA_DIR, 'uploads', file);
export const photoUrl = (file) => `/photos/${file}`;

// Looks at the file's first bytes. The name and type sent by a browser cannot be trusted.
function detectType(bytes) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

async function readBody(request) {
  const tooLarge = () => new ApiError(413, 'Each photo can be at most 5 MB.');
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body || []) {
    size += chunk.length;
    if (size > MAX_BYTES) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Saves an upload under a random name and returns that name.
export async function savePhoto(request) {
  const bytes = await readBody(request);
  const type = detectType(bytes);
  if (!type) throw new ApiError(400, 'Please upload a JPG, PNG or WebP photo.');
  const file = `${randomBytes(16).toString('hex')}.${type}`;
  await mkdir(filePath(''), { recursive: true });
  await writeFile(filePath(file), bytes, { flag: 'wx' });
  return file;
}

export async function readPhoto(file) {
  if (!FILE_NAME.test(file)) return null;
  try {
    return { bytes: await readFile(filePath(file)), type: TYPES[file.split('.')[1]] };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function deletePhotoFiles(files) {
  const results = await Promise.allSettled(files.map((file) => rm(filePath(file), { force: true })));
  results.filter((r) => r.status === 'rejected').forEach((r) => console.error('Could not delete a photo file.', r.reason));
}

export async function photoFilesOfProperty(propertyId) {
  const rows = await queryAll(`SELECT file FROM property_photos WHERE property_id = ? ORDER BY position`, [propertyId]);
  return rows.map((row) => row.file);
}

export async function photoFilesOfHost(hostId) {
  const rows = await queryAll(
    `SELECT f.file FROM property_photos f JOIN properties p ON f.property_id = p.id WHERE p.host_id = ?`,
    [hostId]
  );
  return rows.map((row) => row.file);
}

// Cards everywhere show properties.image, so keep it equal to the first photo.
// Call inside a transaction.
export function syncCover({ one, run }, propertyId) {
  const cover = one(`SELECT file FROM property_photos WHERE property_id = ? ORDER BY position LIMIT 1`, [propertyId]);
  run(`UPDATE properties SET image = ? WHERE id = ?`, [cover ? photoUrl(cover.file) : DEFAULT_IMAGE, propertyId]);
}
