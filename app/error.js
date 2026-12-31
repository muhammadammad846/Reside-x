'use client';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="text-page" style={{ textAlign: 'center' }}>
      <h1>Something went wrong</h1>
      <p style={{ marginBottom: 28 }}>This page could not be shown. Trying again often fixes it.</p>
      <button type="button" className="btn-gold" onClick={reset}>Try again</button>
    </main>
  );
}
