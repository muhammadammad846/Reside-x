import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryAll, queryOne, runQuery, logActivity } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80';

function parseAmenitiesField(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const createPropertySchema = z.object({
  title: z.string().trim().min(2, 'Property title is required.'),
  location: z.string().trim().min(2, 'Location is required.'),
  description: z.string().trim().optional().default(''),
  amenities: z.union([z.array(z.string()), z.string()]).optional().default([]),
  price: z.coerce.number().positive('Price per night must be greater than 0.'),
  beds: z.coerce.number().int().min(1).default(1),
  baths: z.coerce.number().int().min(1).default(1),
  guests: z.coerce.number().int().min(1).default(2),
  type: z.string().trim().min(1).default('Villa'),
  image: z.string().trim().optional().default(''),
  tag: z.string().trim().optional().default('New'),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const type = (searchParams.get('type') || 'All').trim();
    const maxPrice = Number(searchParams.get('maxPrice') || 0);
    const minGuests = Number(searchParams.get('guests') || 0);
    const checkin = (searchParams.get('checkin') || '').trim();
    const checkout = (searchParams.get('checkout') || '').trim();
    const sort = (searchParams.get('sort') || 'recommended').trim();
    const includeUnavailable = searchParams.get('includeUnavailable') !== 'false';

    const conditions = [`u.status != 'Suspended'`];
    const params = [];

    if (!includeUnavailable) {
      conditions.push(`p.status = 'Active'`);
    }

    if (search) {
      conditions.push(`(LOWER(p.title) LIKE ? OR LOWER(p.location) LIKE ?)`);
      params.push(`%${search}%`, `%${search}%`);
    }

    if (type && type !== 'All') {
      conditions.push(`LOWER(p.type) = ?`);
      params.push(type.toLowerCase());
    }

    if (maxPrice > 0) {
      conditions.push(`p.price <= ?`);
      params.push(maxPrice);
    }

    if (minGuests > 0) {
      conditions.push(`p.guests >= ?`);
      params.push(minGuests);
    }

    if (checkin && checkout && checkout > checkin) {
      conditions.push(
        `NOT EXISTS (
          SELECT 1 FROM bookings b
          WHERE b.property_id = p.id
            AND b.status = 'Confirmed'
            AND NOT (b.checkout <= ? OR b.checkin >= ?)
        )`
      );
      params.push(checkin, checkout);
    }

    let orderBy = 'p.id ASC';
    if (sort === 'price_asc') orderBy = 'p.price ASC';
    else if (sort === 'price_desc') orderBy = 'p.price DESC';
    else if (sort === 'rating') orderBy = 'p.rating DESC, p.reviews_count DESC';
    else if (sort === 'newest') orderBy = 'p.id DESC';

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await queryAll(
      `SELECT
         p.id, p.host_id, p.title, p.location, p.description, p.amenities,
         p.cancellation_policy, p.price, p.type,
         p.beds, p.baths, p.guests, p.image, p.tag, p.status,
         p.rating, p.reviews_count AS reviews, p.created_at,
         u.name AS host, u.avatar AS host_avatar
       FROM properties p
       JOIN users u ON p.host_id = u.id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    const properties = rows.map((row) => ({
      ...row,
      amenities: parseAmenitiesField(row.amenities),
      available: row.status === 'Active',
    }));

    return NextResponse.json({ properties });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to load properties.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireAuth(request, ['host']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createPropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid property details.' }, { status: 400 });
    }

    const data = parsed.data;
    const imageUrl = data.image && data.image.startsWith('http') ? data.image : DEFAULT_IMAGE;
    const amenitiesList = Array.isArray(data.amenities)
      ? data.amenities
      : String(data.amenities)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const finalAmenities = amenitiesList.length > 0 ? amenitiesList : ['High-Speed Wi-Fi', 'Free Parking', '24/7 Security'];

    const result = await runQuery(
      `INSERT INTO properties (host_id, title, location, description, amenities, price, type, beds, baths, guests, image, tag, status, rating, reviews_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 4.9, 0)`,
      [
        user.id,
        data.title,
        data.location,
        data.description || `Curated ${data.type.toLowerCase()} in ${data.location} hosted by ${user.name}.`,
        JSON.stringify(finalAmenities),
        data.price,
        data.type,
        data.beds,
        data.baths,
        data.guests,
        imageUrl,
        data.tag,
      ]
    );

    const created = await queryOne(
      `SELECT p.*, u.name AS host, p.reviews_count AS reviews FROM properties p JOIN users u ON p.host_id = u.id WHERE p.id = ?`,
      [result.lastInsertRowid]
    );

    await logActivity('🏡', `${user.name} listed "${data.title}" in ${data.location}`, 'host');

    return NextResponse.json(
      {
        property: {
          ...created,
          amenities: parseAmenitiesField(created.amenities),
          available: created.status === 'Active',
          bookings: 0,
          earnings: 0,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create property.' }, { status: 500 });
  }
}
