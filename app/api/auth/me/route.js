import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';

export async function GET(request) {
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  let extra = {};
  if (user.role === 'guest') {
    const row = await queryOne(`SELECT COUNT(*) AS count FROM bookings WHERE guest_id = ?`, [user.id]);
    extra.bookingsCount = row?.count || 0;
  } else if (user.role === 'host') {
    const row = await queryOne(`SELECT COUNT(*) AS count FROM properties WHERE host_id = ?`, [user.id]);
    extra.propertiesCount = row?.count || 0;
  }

  return NextResponse.json({ user: { ...user, ...extra } });
}
