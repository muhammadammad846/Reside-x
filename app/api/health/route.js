import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';

export async function GET() {
  try {
    const row = await queryOne(`SELECT COUNT(*) AS propertiesCount FROM properties`);
    return NextResponse.json({
      ok: true,
      database: 'sqlite',
      propertiesCount: row?.propertiesCount || 0,
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
