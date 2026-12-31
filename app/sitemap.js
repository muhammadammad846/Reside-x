import { queryAll } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const properties = await queryAll(
    `SELECT p.id FROM properties p JOIN users u ON p.host_id = u.id WHERE p.status = 'Active' AND u.status != 'Suspended'`
  );
  return ['/', '/register', '/login', '/terms', '/privacy', ...properties.map((p) => `/properties/${p.id}`)].map((path) => ({
    url: new URL(path, site).href,
  }));
}
