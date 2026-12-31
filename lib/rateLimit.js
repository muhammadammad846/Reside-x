import { ApiError } from '@/lib/http';

// Counts are kept in memory, so they reset on restart and are per server process.
const buckets = (globalThis.__residexRateLimits ??= new Map());

function current(key) {
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt > Date.now()) return bucket;
  buckets.delete(key);
  return null;
}

export function assertUnderLimit(key, max) {
  const bucket = current(key);
  if (bucket && bucket.count >= max) {
    const minutes = Math.max(1, Math.ceil((bucket.resetAt - Date.now()) / 60000));
    throw new ApiError(429, `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
  }
}

export function countAttempt(key, windowMs) {
  const bucket = current(key);
  if (bucket) {
    bucket.count += 1;
    return;
  }
  if (buckets.size > 10000) {
    for (const [k, b] of buckets) if (b.resetAt <= Date.now()) buckets.delete(k);
  }
  buckets.set(key, { count: 1, resetAt: Date.now() + windowMs });
}

export function clearAttempts(key) {
  buckets.delete(key);
}

// The last address is the one added by your own reverse proxy.
export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',').pop().trim() || 'unknown';
}
