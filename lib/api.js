export const PKR_RATE = 278;

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
}

export function formatPrice(usdAmount, currency = 'USD') {
  const num = Number(usdAmount || 0);
  if (currency === 'PKR') {
    return `Rs. ${Math.round(num * PKR_RATE).toLocaleString()}`;
  }
  return `$${Math.round(num).toLocaleString()}`;
}

// "New" until a guest has reviewed the property.
export function formatRating(rating, reviewCount) {
  return Number(reviewCount) > 0 ? `★ ${Number(rating).toFixed(1)}` : 'New';
}

// Average across reviewed properties, or null when none have reviews.
export function averageRating(properties) {
  const rated = properties.filter((p) => Number(p.reviews_count) > 0);
  if (rated.length === 0) return null;
  return (rated.reduce((sum, p) => sum + Number(p.rating), 0) / rated.length).toFixed(1);
}

// A date offset from today as YYYY-MM-DD in the visitor's own time zone.
export function localDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

export function parseAmenities(val) {
  if (Array.isArray(val)) return val;
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return String(val)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export function formatMemberSince(dateStr) {
  if (!dateStr) return 'Recently';
  const d = new Date(dateStr.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatDateRange(checkin, checkout) {
  if (!checkin || !checkout) return '—';
  const s = new Date(`${checkin}T00:00:00`);
  const e = new Date(`${checkout}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${checkin} – ${checkout}`;
  const opts = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString('en-US', opts)}`;
}

// Where to go after signing in. Only pages on this site are accepted, and only
// guests are sent back, since hosts and admins cannot book.
export function afterSignIn(user) {
  const next = new URLSearchParams(window.location.search).get('next') || '';
  if (user.role === 'guest' && /^\/properties\/\d+(\?[\w=&-]*)?$/.test(next)) return next;
  return `/${user.role}/dashboard`;
}
