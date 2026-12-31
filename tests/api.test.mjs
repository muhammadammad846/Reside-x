// End-to-end API tests. They start the built app with a temporary database.
// Run "npm run build" first, then "npm test".
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const NEXT = path.resolve('node_modules/next/dist/bin/next');
const servers = [];

async function startServer(port, env) {
  const dir = mkdtempSync(path.join(tmpdir(), 'residex-test-'));
  const child = spawn(process.execPath, [NEXT, 'start', '-p', String(port)], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      JWT_SECRET: 'test-secret-'.repeat(4),
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
      DATABASE_PATH: path.join(dir, 'test.sqlite'),
      ...env,
    },
    stdio: 'ignore',
  });
  servers.push({ child, dir });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return base;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The server did not start.');
}

function client(base) {
  let cookie = '';
  return async (method, url, body) => {
    const res = await fetch(`${base}/api${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', cookie },
      body: body === undefined ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie().find((c) => c.startsWith('residex_token='));
    if (set) cookie = set.split(';')[0];
    return { status: res.status, headers: res.headers, data: await res.json() };
  };
}

const day = (offset) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
  return new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
};
const listing = {
  title: 'Test Villa', location: 'Lahore, DHA', description: 'Test', amenities: ['Wifi'],
  price: 100, type: 'Villa', beds: 2, baths: 1, guests: 4, image: '',
};

let base;
let guest;
let host;
let admin;
let anon;

before(async () => {
  base = await startServer(3987, { SEED_DEMO_DATA: 'true' });
  [guest, host, admin, anon] = [client(base), client(base), client(base), client(base)];
  for (const [call, role] of [[guest, 'guest'], [host, 'host'], [admin, 'admin']]) {
    const res = await call('POST', '/auth/login', { email: `${role}@residex.com`, password: `${role}123` });
    assert.equal(res.status, 200, `${role} login`);
  }
});

after(async () => {
  for (const { child, dir } of servers) {
    const closed = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await closed;
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

const newListing = async (extra = {}) => {
  const res = await host('POST', '/properties', { ...listing, ...extra });
  assert.equal(res.status, 201);
  return res.data.property;
};
const book = (call, propertyId, checkin, checkout, guests = 1) =>
  call('POST', '/bookings', { propertyId, checkin, checkout, guests });
const decide = (call, booking, status) => call('PATCH', `/bookings/${booking.data.booking.id}`, { status });

async function newGuest(name) {
  const call = client(base);
  const email = `${name}@example.com`;
  const res = await call('POST', '/auth/register', { name, email, password: 'longenough1', role: 'guest' });
  assert.equal(res.status, 201);
  return { call, email, id: res.data.user.id };
}

test('signed-out visitors and wrong roles are refused', async () => {
  assert.equal((await anon('GET', '/bookings')).status, 401);
  assert.equal((await guest('GET', '/admin/overview')).status, 403);
  assert.equal((await guest('POST', '/properties', listing)).status, 403);
  const other = client(base);
  await other('POST', '/auth/login', { email: 'saira@residex.com', password: 'host123' });
  const property = await newListing();
  assert.equal((await other('PATCH', `/properties/${property.id}`, { price: 1 })).status, 403);
  assert.equal((await other('DELETE', `/properties/${property.id}`)).status, 403);
});

test('registration checks its input', async () => {
  const body = { name: 'Reg Test', email: 'reg@example.com', password: 'longenough1', role: 'guest' };
  const call = client(base);
  assert.equal((await call('POST', '/auth/register', { ...body, password: 'short12' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { ...body, role: 'admin' })).status, 400);
  assert.equal((await call('POST', '/auth/register', body)).status, 201);
  assert.equal((await call('POST', '/auth/register', body)).status, 409);
  assert.equal((await call('POST', '/auth/register', '{broken')).status, 400);
});

test('suspended accounts cannot sign in, and lose their session at once', async () => {
  const mahnoor = { email: 'mahnoor@residex.com', password: 'host123' };
  assert.equal((await client(base)('POST', '/auth/login', mahnoor)).status, 403);
  const user = await newGuest('suspendme');
  assert.equal((await admin('PATCH', `/admin/users/${user.id}`, { status: 'Suspended' })).status, 200);
  assert.equal((await user.call('GET', '/bookings')).status, 401);
  assert.equal((await admin('DELETE', `/admin/users/${user.id}`)).status, 200);
});

test('changing the password signs out other sessions only', async () => {
  const user = await newGuest('changer');
  const second = client(base);
  assert.equal((await second('POST', '/auth/login', { email: user.email, password: 'longenough1' })).status, 200);
  const change = (currentPassword) =>
    user.call('PATCH', '/profile', { name: 'Changer', currentPassword, newPassword: 'evenlonger22' });
  assert.equal((await change('wrong')).status, 400);
  const changed = await change('longenough1');
  assert.equal(changed.status, 200);
  assert.equal('token_version' in changed.data.user, false);
  assert.equal((await user.call('GET', '/auth/me')).status, 200);
  assert.equal((await second('GET', '/auth/me')).status, 401);
});

test('repeated wrong passwords are blocked', async () => {
  const call = client(base);
  const attempt = () => call('POST', '/auth/login', { email: 'nobody@example.com', password: 'wrong' });
  for (let i = 0; i < 10; i += 1) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
});

test('booking dates and guest numbers are checked', async () => {
  const { id } = await newListing();
  assert.equal((await book(guest, id, day(-1), day(2))).status, 400);
  assert.equal((await book(guest, id, day(3), day(3))).status, 400);
  assert.equal((await book(guest, id, day(1), day(200))).status, 400);
  assert.equal((await book(guest, id, '2099-02-31', '2099-03-03')).status, 400);
  assert.equal((await book(guest, id, day(1), day(2), 5)).status, 400);
  const ok = await book(guest, id, day(0), day(3), 2);
  assert.equal(ok.status, 201);
  assert.equal(ok.data.booking.total_price, 300);
});

test('overlapping bookings cannot both be confirmed', async () => {
  const { id } = await newListing();
  const first = await book(guest, id, day(10), day(12));
  const backToBack = await book(guest, id, day(12), day(14));
  const clash = await book(guest, id, day(11), day(13));
  assert.equal((await decide(guest, first, 'Confirmed')).status, 403);
  const results = await Promise.all([decide(host, first, 'Confirmed'), decide(host, clash, 'Confirmed')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const other = results[0].status === 200 ? clash : first;
  assert.equal((await decide(host, other, 'Declined')).status, 200);
  if (other === clash) assert.equal((await decide(host, backToBack, 'Confirmed')).status, 200);
  assert.equal((await book(guest, id, day(11), day(12))).status, 409);
});

test('hosts can block dates, and guests cannot book them', async () => {
  const { id } = await newListing();
  const url = `/properties/${id}/blocks`;
  const early = await book(guest, id, day(30), day(32));
  const body = { start: day(31), end: day(35), note: 'Family visit' };
  assert.equal((await guest('POST', url, body)).status, 403);
  const other = client(base);
  await other('POST', '/auth/login', { email: 'saira@residex.com', password: 'host123' });
  assert.equal((await other('POST', url, body)).status, 403);
  assert.equal((await host('POST', url, { start: day(-2), end: day(2) })).status, 400);
  assert.equal((await host('POST', url, { start: day(5), end: day(5) })).status, 400);

  const block = await host('POST', url, body);
  assert.equal(block.status, 201);
  assert.equal((await host('POST', url, body)).status, 409);
  assert.equal((await decide(host, early, 'Confirmed')).status, 409);
  assert.equal((await book(guest, id, day(34), day(36))).status, 409);
  assert.equal((await book(guest, id, day(35), day(36))).status, 201);

  const search = await anon('GET', `/properties?checkin=${day(32)}&checkout=${day(33)}`);
  assert.equal(search.data.properties.some((p) => p.id === id), false);
  const shown = (await anon('GET', `/properties/${id}`)).data.unavailable;
  assert.deepEqual(shown, [{ start: day(31), end: day(35) }]);

  assert.equal((await other('DELETE', `${url}/${block.data.block.id}`)).status, 404);
  assert.equal((await host('DELETE', `${url}/${block.data.block.id}`)).status, 200);
  assert.equal((await decide(host, early, 'Confirmed')).status, 200);
  assert.equal((await host('POST', url, body)).status, 409);
});

test('hosts can upload, reorder and delete photos', async () => {
  const { id } = await newListing();
  const url = `/properties/${id}/photos`;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const uploads = () => readdirSync(path.join(servers[0].dir, 'uploads')).length;

  assert.equal((await guest('POST', url, png)).status, 403);
  assert.equal((await host('POST', url, Buffer.from('<svg onload="alert(1)"/>'))).status, 400);
  assert.equal((await host('POST', url, Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]))).status, 413);

  const first = (await host('POST', url, png)).data.photo;
  const second = (await host('POST', url, png)).data.photo;
  const shown = async () => (await anon('GET', `/properties/${id}`)).data;
  assert.deepEqual((await shown()).photos, [first.url, second.url]);
  assert.equal((await shown()).property.image, first.url);

  const served = await fetch(base + first.url);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), png);
  assert.equal((await fetch(`${base}/photos/..%2Ftest.sqlite`)).status, 404);

  const other = client(base);
  await other('POST', '/auth/login', { email: 'saira@residex.com', password: 'host123' });
  assert.equal((await other('DELETE', `${url}/${first.id}`)).status, 403);

  assert.equal((await host('PATCH', `${url}/${second.id}`)).status, 200);
  assert.equal((await shown()).property.image, second.url);
  assert.equal((await host('DELETE', `${url}/${second.id}`)).status, 200);
  assert.equal((await shown()).property.image, first.url);
  assert.equal((await fetch(base + second.url)).status, 404);

  for (let i = 0; i < 7; i += 1) assert.equal((await host('POST', url, png)).status, 201);
  assert.equal((await host('POST', url, png)).status, 409);
  assert.equal(uploads(), 8);
  assert.equal((await host('DELETE', `/properties/${id}`)).status, 200);
  assert.equal(uploads(), 0);
});

test('admin charts add up', async () => {
  const { charts, reports } = (await admin('GET', '/admin/overview')).data;
  const sum = (rows) => rows.reduce((total, row) => total + row.value, 0);
  assert.equal(charts.months.length, 12);
  assert.equal(sum(charts.statuses), reports.totalBookings);
  assert.equal(sum(charts.cities), reports.grossRevenue);
});

test('closed bookings stay closed', async () => {
  const { id } = await newListing();
  const booking = await book(guest, id, day(5), day(6));
  assert.equal((await decide(guest, booking, 'Cancelled')).status, 200);
  assert.equal((await decide(host, booking, 'Confirmed')).status, 409);
  assert.equal((await decide(guest, booking, 'Cancelled')).status, 409);
});

test('only guests whose stay has started can review, and only once', async () => {
  const property = await newListing();
  assert.equal(property.rating, 0);
  const review = { propertyId: property.id, rating: 4, comment: 'Lovely place' };
  assert.equal((await guest('POST', '/reviews', review)).status, 403);
  const future = await book(guest, property.id, day(20), day(21));
  await decide(host, future, 'Confirmed');
  assert.equal((await guest('POST', '/reviews', review)).status, 403);
  const now = await book(guest, property.id, day(0), day(1));
  await decide(host, now, 'Confirmed');
  assert.equal((await decide(guest, now, 'Cancelled')).status, 409);
  assert.equal((await guest('POST', '/reviews', review)).status, 201);
  assert.equal((await guest('POST', '/reviews', review)).status, 409);
  const { data } = await anon('GET', `/properties/${property.id}`);
  assert.equal(data.property.rating, 4);
  assert.equal(data.reviews.length, 1);
});

test('listings can be edited, paused and deleted safely', async () => {
  const { id } = await newListing();
  assert.equal((await host('PATCH', `/properties/${id}`, { price: 120 })).data.property.price, 120);
  assert.equal((await host('PATCH', `/properties/${id}`, { image: 'javascript:alert(1)' })).status, 400);
  const booking = await book(guest, id, day(3), day(4));
  assert.equal((await host('DELETE', `/properties/${id}`)).status, 409);
  await decide(host, booking, 'Declined');
  await host('PATCH', `/properties/${id}`, { status: 'Paused' });
  assert.equal((await book(guest, id, day(3), day(4))).status, 400);
  assert.equal((await host('DELETE', `/properties/${id}`)).status, 200);
  assert.equal((await anon('GET', `/properties/${id}`)).status, 404);
  const mine = await guest('GET', '/bookings');
  assert.equal(mine.data.bookings.some((b) => b.property_id === id), false);
});

test('favorites, search, stats and sign-out work', async () => {
  const { id } = await newListing({ title: 'Findable Cottage' });
  assert.equal((await guest('POST', '/favorites', { propertyId: id })).data.saved, true);
  assert.equal((await guest('GET', '/favorites')).data.favoriteIds.includes(id), true);
  assert.equal((await guest('POST', '/favorites', { propertyId: id })).data.saved, false);
  assert.equal((await guest('POST', '/favorites', { propertyId: 999999 })).status, 404);
  assert.equal((await anon('GET', '/properties?search=findable')).data.properties.length, 1);
  const stats = (await anon('GET', '/stats')).data;
  assert.ok(stats.stays > 0 && stats.reviewCount > 0 && stats.reviews.length <= 3);
  const { call } = await newGuest('leaver');
  assert.equal((await call('POST', '/auth/logout')).status, 200);
  assert.equal((await call('GET', '/auth/me')).status, 401);
});

test('security headers are sent', async () => {
  const { headers } = await anon('GET', '/health');
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-powered-by'), null);
  assert.equal(headers.get('cache-control'), 'no-store');
});

test('a live site has no demo data and creates its admin from the settings', async () => {
  const live = await startServer(3988, {
    SEED_DEMO_DATA: 'false', ADMIN_EMAIL: 'Owner@Example.com', ADMIN_PASSWORD: 'a-long-admin-pass',
  });
  const call = client(live);
  assert.equal((await call('GET', '/properties')).data.properties.length, 0);
  assert.equal((await call('POST', '/auth/login', { email: 'admin@residex.com', password: 'admin123' })).status, 401);
  const res = await call('POST', '/auth/login', { email: 'owner@example.com', password: 'a-long-admin-pass' });
  assert.equal(res.data.user.role, 'admin');
  assert.equal((await fetch(`${live}/login`).then((r) => r.text())).includes('admin123'), false);
});

test('a live site refuses to start without a secret', async () => {
  const child = spawn(process.execPath, [NEXT, 'start', '-p', '3989'], {
    env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 'too-short' }, stdio: 'ignore',
  });
  const code = await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(() => resolve('still running'), 10000)),
  ]);
  child.kill();
  assert.notEqual(code, 'still running');
  assert.notEqual(code, 0);
});
