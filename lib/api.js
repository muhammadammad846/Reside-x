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
  const s = new Date(checkin);
  const e = new Date(checkout);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${checkin} – ${checkout}`;
  const opts = { month: 'short', day: 'numeric', year: 'numeric' };
  return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString('en-US', opts)}`;
}
