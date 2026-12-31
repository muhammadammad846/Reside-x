import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="text-page" style={{ textAlign: 'center' }}>
      <h1>Page not found</h1>
      <p style={{ marginBottom: 28 }}>This page does not exist or has moved.</p>
      <Link href="/" className="btn-gold" style={{ color: '#080810', textDecoration: 'none' }}>Go to the homepage</Link>
    </main>
  );
}
