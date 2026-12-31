import { queryAll } from '@/lib/db';
import { todayString } from '@/lib/config';

const MONTHS_BACK = 5;
const MONTHS_AHEAD = 6;
const MAX_CITIES = 7;

function monthsAround(today) {
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: MONTHS_BACK + 1 + MONTHS_AHEAD }, (_, i) =>
    new Date(Date.UTC(year, month - 1 - MONTHS_BACK + i, 1)).toISOString().slice(0, 7)
  );
}

export async function getChartData() {
  const monthRows = await queryAll(
    `SELECT substr(checkin, 1, 7) AS month,
            SUM(status = 'Confirmed') AS confirmed, SUM(status = 'Pending') AS pending
     FROM bookings WHERE status IN ('Confirmed', 'Pending') GROUP BY month`
  );
  const byMonth = new Map(monthRows.map((row) => [row.month, row]));
  const months = monthsAround(todayString()).map((month) => ({
    month,
    confirmed: byMonth.get(month)?.confirmed || 0,
    pending: byMonth.get(month)?.pending || 0,
  }));

  // The city is the part of the location before the first comma.
  const revenueRows = await queryAll(
    `SELECT p.location, SUM(b.total_price) AS revenue
     FROM bookings b JOIN properties p ON b.property_id = p.id
     WHERE b.status = 'Confirmed' GROUP BY p.location`
  );
  const revenue = new Map();
  for (const row of revenueRows) {
    const city = row.location.split(',')[0].trim();
    revenue.set(city, (revenue.get(city) || 0) + row.revenue);
  }
  const ranked = [...revenue].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const cities = ranked.slice(0, MAX_CITIES);
  const rest = ranked.slice(MAX_CITIES).reduce((sum, city) => sum + city.value, 0);
  if (rest > 0) cities.push({ label: 'Other cities', value: rest });

  const statusRows = await queryAll(`SELECT status, COUNT(*) AS count FROM bookings GROUP BY status`);
  const counts = new Map(statusRows.map((row) => [row.status, row.count]));
  const statuses = ['Confirmed', 'Pending', 'Declined', 'Cancelled'].map((label) => ({ label, value: counts.get(label) || 0 }));

  return { months, cities, statuses };
}
