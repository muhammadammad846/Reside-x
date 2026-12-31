import LoginForm from './LoginForm';
import { isDemoMode } from '@/lib/config';

export const metadata = { title: 'Sign In' };
// Checked on every visit, so demo logins follow the server's current setting.
export const dynamic = 'force-dynamic';

const DEMO_ACCOUNTS = [
  { role: 'Guest', email: 'guest@residex.com', pass: 'guest123' },
  { role: 'Host', email: 'host@residex.com', pass: 'host123' },
  { role: 'Admin', email: 'admin@residex.com', pass: 'admin123' },
];

export default async function LoginPage({ searchParams }) {
  const { next } = await searchParams;
  return <LoginForm demoAccounts={isDemoMode() ? DEMO_ACCOUNTS : []} next={typeof next === 'string' ? next : ''} />;
}
