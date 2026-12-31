import { NextResponse } from 'next/server';
import { handleError } from '@/lib/http';
import { queryOne } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await queryOne(`SELECT 1 AS ok`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, 'Database unavailable.');
  }
}
