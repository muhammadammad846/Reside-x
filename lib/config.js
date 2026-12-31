// Demo mode loads sample accounts and listings and shows the demo logins.
// It is on in development and off in production unless SEED_DEMO_DATA says otherwise.
export function isDemoMode() {
  if (process.env.SEED_DEMO_DATA) return process.env.SEED_DEMO_DATA === 'true';
  return process.env.NODE_ENV !== 'production';
}

// Passwords that are public in the source code. Refused when demo mode is off.
export const DEMO_PASSWORDS = new Set(['guest123', 'host123', 'admin123']);

const DEV_SECRET = 'residex-dev-fallback-secret-key-2026';

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV !== 'production') return secret || DEV_SECRET;
  if (!secret || secret.length < 32 || secret === DEV_SECRET) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 characters. Run "npm run setup" to create one.');
  }
  return secret;
}

// Today as YYYY-MM-DD where the properties are, whatever time zone the server uses.
export function todayString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIMEZONE || 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
