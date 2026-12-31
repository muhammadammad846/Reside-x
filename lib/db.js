import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { isDemoMode } from '@/lib/config';

const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH)
  : path.join(/* turbopackIgnore: true */ process.cwd(), 'data', 'residex.sqlite');

export const DATA_DIR = path.dirname(DB_PATH);

function sanitizeParams(params = []) {
  return params.map((p) => (p === undefined ? null : p));
}

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'RX';
}

function tryAlter(db, sql) {
  try {
    db.exec(sql);
  } catch {
    // Column already exists
  }
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('guest', 'host', 'admin')),
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Suspended', 'Flagged')),
      avatar TEXT NOT NULL DEFAULT 'RX',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      host_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      amenities TEXT NOT NULL DEFAULT '[]',
      cancellation_policy TEXT NOT NULL DEFAULT 'Free cancellation up to 48 hours before check-in',
      price REAL NOT NULL,
      type TEXT NOT NULL DEFAULT 'Villa',
      beds INTEGER NOT NULL DEFAULT 1,
      baths INTEGER NOT NULL DEFAULT 1,
      guests INTEGER NOT NULL DEFAULT 2,
      image TEXT NOT NULL,
      tag TEXT NOT NULL DEFAULT 'Featured',
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Paused')),
      rating REAL NOT NULL DEFAULT 0,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe schema upgrades if DB existed from earlier run
  tryAlter(db, `ALTER TABLE properties ADD COLUMN description TEXT NOT NULL DEFAULT '';`);
  tryAlter(db, `ALTER TABLE properties ADD COLUMN amenities TEXT NOT NULL DEFAULT '[]';`);
  tryAlter(db, `ALTER TABLE properties ADD COLUMN cancellation_policy TEXT NOT NULL DEFAULT 'Free cancellation up to 48 hours before check-in';`);

  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      property_id INTEGER NOT NULL,
      guest_id INTEGER NOT NULL,
      checkin TEXT NOT NULL,
      checkout TEXT NOT NULL,
      guests_count INTEGER NOT NULL DEFAULT 1,
      nights INTEGER NOT NULL DEFAULT 1,
      total_price REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Confirmed', 'Declined', 'Cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (guest_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      property_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, property_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      guest_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (guest_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      icon TEXT NOT NULL,
      text TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Nights a host keeps for themselves, from start_date up to but not including end_date.
  db.exec(`
    CREATE TABLE IF NOT EXISTS blocked_dates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_blocked_property ON blocked_dates(property_id);
  `);

  // Uploaded photos. The file itself is in the uploads folder; the lowest position is the cover.
  db.exec(`
    CREATE TABLE IF NOT EXISTS property_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      file TEXT NOT NULL UNIQUE,
      position INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_photos_property ON property_photos(property_id, position);
  `);

  // Raised when a password changes, which signs out every other session.
  tryAlter(db, `ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;`);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_properties_host ON properties(host_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_property ON bookings(property_id, status);
    CREATE INDEX IF NOT EXISTS idx_bookings_guest ON bookings(guest_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_property ON reviews(property_id);
  `);
}

function seedDemoData(db) {
  const run = (sql, params = []) => Number(db.prepare(sql).run(...params).lastInsertRowid);

  const insertUser = (name, email, password, role, status = 'Active', createdAt = '2025-10-01 10:00:00') => {
    const hash = bcrypt.hashSync(password, 10);
    return run(
      `INSERT INTO users (name, email, password_hash, role, status, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, email.toLowerCase(), hash, role, status, getInitials(name), createdAt]
    );
  };

  // Primary demo accounts
  const guestDemoId = insertUser('Hamza Tariq', 'guest@residex.com', 'guest123', 'guest', 'Active', '2025-10-12 09:30:00');
  const hostDemoId = insertUser('Zain Malik', 'host@residex.com', 'host123', 'host', 'Active', '2025-01-15 11:00:00');
  insertUser('ResideX Admin', 'admin@residex.com', 'admin123', 'admin', 'Active', '2025-01-01 08:00:00');

  // Additional realistic Pakistani hosts & guests
  const sairaId = insertUser('Saira Qureshi', 'saira@residex.com', 'host123', 'host', 'Active', '2025-03-08 14:20:00');
  const bilalId = insertUser('Bilal Siddiqui', 'bilal@residex.com', 'host123', 'host', 'Active', '2025-02-19 16:45:00');
  const mahnoorId = insertUser('Mahnoor Raza', 'mahnoor@residex.com', 'host123', 'host', 'Suspended', '2025-05-03 12:10:00');
  const daniyalId = insertUser('Daniyal Afridi', 'daniyal@residex.com', 'host123', 'host', 'Active', '2025-04-21 10:15:00');

  const ayeshaId = insertUser('Ayesha Khan', 'ayesha@residex.com', 'guest123', 'guest', 'Active', '2025-02-10 09:00:00');
  const omarId = insertUser('Omar Farooq', 'omar@residex.com', 'guest123', 'guest', 'Active', '2025-01-22 13:40:00');
  const sanaId = insertUser('Sana Javed', 'sana@residex.com', 'guest123', 'guest', 'Active', '2025-06-14 15:05:00');
  insertUser('Kamran Sheikh', 'kamran@residex.com', 'guest123', 'guest', 'Flagged', '2025-09-02 18:30:00');

  const insertProperty = (
    hostId,
    title,
    location,
    description,
    amenities,
    price,
    type,
    beds,
    baths,
    guests,
    image,
    tag,
    status,
    rating,
    reviewsCount
  ) => {
    return run(
      `INSERT INTO properties (host_id, title, location, description, amenities, price, type, beds, baths, guests, image, tag, status, rating, reviews_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [hostId, title, location, description, JSON.stringify(amenities), price, type, beds, baths, guests, image, tag, status, rating, reviewsCount]
    );
  };

  const prop1 = insertProperty(
    hostDemoId,
    'Margalla Hills Luxury Villa',
    'Islamabad, F-6 / Margalla Hills',
    'Elegant architectural villa overlooking the Margalla Hills with private landscaped garden, rooftop lounge, solar backup, and 24/7 gated security—minutes from Faisal Mosque and Kohsar Market.',
    ['High-Speed Wi-Fi', 'Solar Backup Power', 'Mountain View', 'Private Lawn', 'Air Conditioning', '24/7 Security', 'Free Parking'],
    220,
    'Villa',
    4,
    3,
    8,
    'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80',
    'Featured',
    'Active',
    4.9,
    2
  );

  const prop2 = insertProperty(
    sairaId,
    'Hunza Valley Panoramic Chalet',
    'Hunza, Karimabad, Gilgit-Baltistan',
    'Hand-crafted cedar & stone chalet with unobstructed floor-to-ceiling views of Rakaposhi and Ultar Sar. Includes cozy fireplace, organic Hunza breakfast, and reliable high-speed fiber internet.',
    ['Rakaposhi View', 'Wood Fireplace', 'Breakfast Included', 'High-Speed Wi-Fi', 'Heating', 'Free Parking'],
    180,
    'Chalet',
    3,
    2,
    6,
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80',
    'Popular',
    'Active',
    4.9,
    2
  );

  const prop3 = insertProperty(
    bilalId,
    'Clifton Seafront Penthouse',
    'Karachi, Clifton Block 2',
    'Ultra-modern penthouse overlooking the Arabian Sea with private wrap-around terrace, smart home controls, standby generator, and concierge elevator access near Boat Basin dining.',
    ['Arabian Sea View', 'Private Terrace', 'Backup Generator', 'Air Conditioning', 'Gym Access', '24/7 Concierge'],
    260,
    'Penthouse',
    4,
    4,
    8,
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80',
    'Luxury',
    'Active',
    5.0,
    1
  );

  const prop4 = insertProperty(
    daniyalId,
    'Gulberg Royal Heritage Estate',
    'Lahore, Gulberg III',
    'Grand contemporary estate in the heart of Gulberg with private courtyard pool, chef kitchen, spacious majlis lounge, and quick access to MM Alam Road & Liberty Market.',
    ['Private Pool', 'Equipped Kitchen', 'Air Conditioning', 'High-Speed Wi-Fi', 'Backup Power', 'Free Parking'],
    240,
    'Estate',
    5,
    5,
    10,
    'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&q=80',
    'Featured',
    'Active',
    4.8,
    1
  );

  const prop5 = insertProperty(
    hostDemoId,
    'Murree Pinewood Mountain Retreat',
    'Murree, Bhurban Hills',
    'Secluded timber chalet nestled among century-old pine trees in Bhurban. Features heated floors, sunset BBQ deck, bonfire lounge, and fast connectivity for remote escapes.',
    ['Pine Forest Deck', 'Heating & Fireplace', 'BBQ Patio', 'High-Speed Wi-Fi', 'Free Parking'],
    150,
    'Chalet',
    3,
    3,
    6,
    'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=800&q=80',
    'Trending',
    'Active',
    4.7,
    1
  );

  const prop6 = insertProperty(
    sairaId,
    'Shangrila Lakeside Eco Bungalow',
    'Skardu, Lower Kachura',
    'Serene lakeside eco-bungalow beside turquoise glacial waters in Skardu. Ideal for couples and small families seeking crisp mountain air, orchard views, and guided valley treks.',
    ['Lakefront Access', 'Organic Breakfast', 'Heating', 'Hiking Trails', 'High-Speed Wi-Fi'],
    160,
    'Bungalow',
    2,
    2,
    4,
    'https://images.unsplash.com/photo-1596178060671-7a80dc8059ea?w=800&q=80',
    'New',
    'Active',
    4.8,
    1
  );

  const prop7 = insertProperty(
    daniyalId,
    'Malam Jabba Alpine Lodge',
    'Swat, Malam Jabba',
    'Scenic mountain lodge overlooking Swat Valley slopes with warm cedar interiors, mountain-view balcony, 24/7 hot water, and private parking.',
    ['Slope Access', 'Mountain View', 'Heating', 'Free Parking', 'High-Speed Wi-Fi'],
    140,
    'Chalet',
    3,
    2,
    6,
    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&q=80',
    'Popular',
    'Active',
    4.8,
    1
  );

  const prop8 = insertProperty(
    mahnoorId,
    'Kunhar Riverfront Villa',
    'Naran, Kaghan Valley',
    'Spacious riverfront retreat steps from the Kunhar River with lawn bonfire pit, full kitchen, and standby power for summer Kaghan getaways.',
    ['Riverfront View', 'Bonfire Pit', 'Backup Power', 'Equipped Kitchen', 'Free Parking'],
    175,
    'Villa',
    4,
    3,
    8,
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80',
    'Featured',
    'Active',
    4.7,
    0
  );

  insertProperty(
    hostDemoId,
    'Bani Gala Lakefront Residence',
    'Islamabad, Bani Gala',
    'Private lakeside residence near Rawal Lake with infinity terrace and landscaped courtyard.',
    ['Lake View', 'Private Lawn', 'Solar Backup Power', '24/7 Security'],
    195,
    'Villa',
    4,
    3,
    8,
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80',
    'Featured',
    'Paused',
    4.9,
    0
  );

  const insertBooking = (code, propId, guestId, checkin, checkout, guestsCount, nights, totalPrice, status) => {
    run(
      `INSERT INTO bookings (booking_code, property_id, guest_id, checkin, checkout, guests_count, nights, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [code, propId, guestId, checkin, checkout, guestsCount, nights, totalPrice, status]
    );
  };

  insertBooking('BK-101', prop1, guestDemoId, '2026-12-14', '2026-12-18', 4, 4, 880, 'Confirmed');
  insertBooking('BK-102', prop4, guestDemoId, '2027-01-05', '2027-01-08', 5, 3, 720, 'Pending');
  insertBooking('BK-103', prop1, ayeshaId, '2027-01-14', '2027-01-19', 4, 5, 1100, 'Confirmed');
  insertBooking('BK-104', prop5, omarId, '2027-02-02', '2027-02-05', 3, 3, 450, 'Pending');
  insertBooking('BK-105', prop3, sanaId, '2027-02-15', '2027-02-18', 4, 3, 780, 'Confirmed');
  insertBooking('BK-106', prop2, ayeshaId, '2027-03-01', '2027-03-05', 3, 4, 720, 'Confirmed');
  insertBooking('BK-107', prop7, omarId, '2027-03-10', '2027-03-14', 2, 4, 560, 'Confirmed');

  run(`INSERT INTO favorites (user_id, property_id) VALUES (?, ?)`, [guestDemoId, prop1]);
  run(`INSERT INTO favorites (user_id, property_id) VALUES (?, ?)`, [guestDemoId, prop2]);
  run(`INSERT INTO favorites (user_id, property_id) VALUES (?, ?)`, [guestDemoId, prop3]);

  const initialReviews = [
    [prop1, ayeshaId, 5, 'Spotless villa with breathtaking Margalla views! Solar backup worked seamlessly and Zain was a wonderful host.'],
    [prop1, omarId, 5, 'Best family stay in Islamabad. Super quiet neighborhood, close to Kohsar Market, and very secure.'],
    [prop2, ayeshaId, 5, 'Waking up to Rakaposhi from the balcony felt unreal. The organic Hunza breakfast was unforgettable.'],
    [prop2, sanaId, 5, 'Cozy fireplace, fast Wi-Fi, and super clean rooms. Easily rivals top international chalets.'],
    [prop3, sanaId, 5, 'Stunning Arabian Sea sunset from the terrace! Feels like a 5-star hotel penthouse in Clifton.'],
    [prop4, omarId, 5, 'Spacious estate in Gulberg III—great pool, clean rooms, and ideal for our family wedding trip in Lahore.'],
    [prop5, guestDemoId, 5, 'Loved the Bhurban pine forest mornings and the BBQ deck at night.'],
    [prop6, sanaId, 5, 'Pure peace beside Lower Kachura lake in Skardu. Highly recommended!'],
    [prop7, omarId, 5, 'Right near the Malam Jabba slopes with warm heating and gorgeous valley views.'],
  ];
  for (const [pId, gId, rating, comment] of initialReviews) {
    run(`INSERT INTO reviews (property_id, guest_id, rating, comment) VALUES (?, ?, ?, ?)`, [pId, gId, rating, comment]);
  }

  const initialActivities = [
    ['🏡', 'Zain Malik listed "Margalla Hills Luxury Villa" in Islamabad', 'host'],
    ['📅', 'Hamza Tariq booked "Margalla Hills Luxury Villa" (Dec 14 – Dec 18)', 'booking'],
    ['⭐', 'Sana Javed left a 5-star review on "Clifton Seafront Penthouse" in Karachi', 'review'],
    ['🚨', 'Kamran Sheikh flagged for suspicious booking activity', 'alert'],
    ['💰', 'Payout of $780 processed to Bilal Siddiqui (Karachi)', 'payout'],
    ['👤', 'New guest registration: Sana Javed', 'register'],
  ];
  for (const [icon, text, type] of initialActivities) {
    run(`INSERT INTO activities (icon, text, type) VALUES (?, ?, ?)`, [icon, text, type]);
  }
}

function createFirstAdmin(db) {
  if (db.prepare(`SELECT id FROM users WHERE role = 'admin'`).get()) return;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('ResideX has no admin account. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.');
    return;
  }
  if (password.length < 12) {
    console.warn('ADMIN_PASSWORD must be at least 12 characters. No admin account was created.');
    return;
  }
  db.prepare(
    `INSERT INTO users (name, email, password_hash, role, status, avatar) VALUES ('ResideX Admin', ?, ?, 'admin', 'Active', 'RA')`
  ).run(email, bcrypt.hashSync(password, 12));
}

function inTransaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function initDb() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  createSchema(db);
  inTransaction(db, () => {
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
    if (count === 0 && isDemoMode()) seedDemoData(db);
    createFirstAdmin(db);
  });
  return db;
}

function getDb() {
  return (globalThis.__residexDb ??= initDb());
}

const all = (sql, params = []) => getDb().prepare(sql).all(...sanitizeParams(params));
const one = (sql, params = []) => getDb().prepare(sql).get(...sanitizeParams(params)) || null;
const run = (sql, params = []) => {
  const result = getDb().prepare(sql).run(...sanitizeParams(params));
  return { lastInsertRowid: Number(result.lastInsertRowid), changes: Number(result.changes) };
};

export async function queryAll(sql, params) {
  return all(sql, params);
}

export async function queryOne(sql, params) {
  return one(sql, params);
}

export async function runQuery(sql, params) {
  return run(sql, params);
}

// Runs checks and writes as one step, so two requests cannot slip past each other.
// `work` must be synchronous.
export async function transaction(work) {
  return inTransaction(getDb(), () => work({ all, one, run }));
}

export async function logActivity(icon, text, type = 'system') {
  return run(`INSERT INTO activities (icon, text, type) VALUES (?, ?, ?)`, [icon, text, type]);
}

export { getInitials };
