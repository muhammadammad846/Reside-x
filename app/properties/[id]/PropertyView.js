'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import AvailabilityCalendar from '@/components/AvailabilityCalendar';
import PhotoGallery from '@/components/PhotoGallery';
import InfoButton from '@/components/InfoButton';
import { apiFetch, formatDateRange, formatPrice, formatRating } from '@/lib/api';
import { nightsBetween, overlapsAny } from '@/lib/dates';

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '');

export default function PropertyView({ property, photos, reviews, unavailable: initialUnavailable, today }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(undefined);
  const [currency, setCurrency] = useState('PKR');
  const [unavailable, setUnavailable] = useState(initialUnavailable);
  const [dates, setDates] = useState({ start: '', end: '' });
  const [openMonth, setOpenMonth] = useState('');
  const [guests, setGuests] = useState(Math.min(2, property.guests));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [shareText, setShareText] = useState('🔗 Share');

  const nights = nightsBetween(dates.start, dates.end);

  useEffect(() => {
    const saved = localStorage.getItem('residex_currency');
    if (saved === 'USD' || saved === 'PKR') setCurrency(saved);
    apiFetch('/api/auth/me').then((res) => setUser(res.user)).catch(() => setUser(null));

    // Dates and guests come back in the address after signing in, or from a search.
    const query = new URLSearchParams(window.location.search);
    const [start, end] = [query.get('checkin'), query.get('checkout')];
    if (isDate(start) && isDate(end) && start >= today && end > start && !overlapsAny(initialUnavailable, start, end)) {
      setDates({ start, end });
      setOpenMonth(start);
    }
    const wanted = Number(query.get('guests'));
    if (Number.isInteger(wanted) && wanted >= 1 && wanted <= property.guests) setGuests(wanted);
  }, [initialUnavailable, property.guests, today]);

  const toggleCurrency = () => {
    const next = currency === 'PKR' ? 'USD' : 'PKR';
    setCurrency(next);
    localStorage.setItem('residex_currency', next);
  };

  const share = async () => {
    const url = window.location.origin + pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: property.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareText('✓ Link copied');
      setTimeout(() => setShareText('🔗 Share'), 2000);
    } catch (err) {
      if (err.name !== 'AbortError') window.prompt('Copy this link:', url);
    }
  };

  const book = async () => {
    setError('');
    if (!user) {
      const query = new URLSearchParams({ checkin: dates.start, checkout: dates.end, guests: String(guests) });
      router.push(`/login?${new URLSearchParams({ next: `${pathname}?${query}` })}`);
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ propertyId: property.id, checkin: dates.start, checkout: dates.end, guests }),
      });
      setSent(true);
    } catch (err) {
      setError(err.message);
      if (err.status === 409) {
        // Someone else took these dates while this page was open.
        const latest = await apiFetch(`/api/properties/${property.id}`).catch(() => null);
        if (latest) {
          setUnavailable(latest.unavailable);
          setDates({ start: '', end: '' });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const dashboard = user && `/${user.role}/dashboard`;
  const canBook = property.available && (!user || user.role === 'guest');

  return (
    <div style={{ minHeight: '100vh', background: '#080810' }}>
      <header className="property-header">
        <Link href="/" className="property-brand"><span>R</span>ResideX</Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="property-chip" onClick={toggleCurrency} aria-label={`Prices in ${currency}. Change currency`}>{currency}</button>
          <button type="button" className="property-chip" onClick={share}>{shareText}</button>
          {user !== undefined && (
            <Link href={dashboard || `/login?next=${encodeURIComponent(pathname)}`} className="btn-outline" style={{ padding: '8px 16px', fontSize: 13, textDecoration: 'none' }}>
              {user ? 'Dashboard' : 'Sign In'}
            </Link>
          )}
        </div>
      </header>

      <main className="property-main">
        <PhotoGallery photos={photos} title={property.title} />

        <div className="property-columns">
          <div>
            <h1 className="property-title">{property.title}<InfoButton topic="propertyPage" /></h1>
            <p style={{ color: '#9ca3af', fontSize: 14, margin: '6px 0 16px' }}>
              📍 {property.location} · Hosted by {property.host} · <span style={{ color: '#D4AF37' }}>{formatRating(property.rating, property.reviews)}</span>
              {property.reviews > 0 && ` (${property.reviews})`}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className="badge badge-gold">{property.type}</span>
              <span className="badge badge-blue">🛏 {property.beds} {property.beds === 1 ? 'Bedroom' : 'Bedrooms'}</span>
              <span className="badge badge-blue">🚿 {property.baths} {property.baths === 1 ? 'Bathroom' : 'Bathrooms'}</span>
              <span className="badge badge-blue">👥 Up to {property.guests} {property.guests === 1 ? 'Guest' : 'Guests'}</span>
            </div>

            <section className="property-section">
              <h2>About This Property<InfoButton topic="detailAbout" /></h2>
              <p>{property.description}</p>
            </section>

            {property.amenities.length > 0 && (
              <section className="property-section">
                <h2>What This Place Offers<InfoButton topic="detailAmenities" /></h2>
                <ul className="property-amenities">
                  {property.amenities.map((item) => <li key={item}>✦ {item}</li>)}
                </ul>
              </section>
            )}

            <section className="property-section">
              <h2>Cancellation</h2>
              <p>{property.cancellation_policy}</p>
            </section>

            <section className="property-section">
              <h2>Guest Reviews ({reviews.length})<InfoButton topic="detailReviews" /></h2>
              {reviews.length === 0 && <p>No reviews yet for this stay.</p>}
              {reviews.map((review) => (
                <article key={review.id} className="property-review">
                  <div><strong>{review.guest_name}</strong><span aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}</span></div>
                  <p>{review.comment}</p>
                </article>
              ))}
            </section>
          </div>

          <aside className="glass-card property-booking" aria-label="Book this stay">
            {sent ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }} role="status">
                <div style={{ fontSize: 44 }} aria-hidden="true">🎉</div>
                <h2 style={{ color: '#D4AF37', fontSize: 20, fontWeight: 800, margin: '8px 0' }}>Request sent</h2>
                <p style={{ color: '#9ca3af', fontSize: 14, marginBottom: 20 }}>
                  {property.host} will accept or decline your stay for {formatDateRange(dates.start, dates.end)}.
                </p>
                <Link href="/guest/dashboard?tab=bookings" className="btn-gold" style={{ textDecoration: 'none' }}>See My Bookings</Link>
              </div>
            ) : (
              <>
                <p style={{ marginBottom: 16 }}>
                  <strong style={{ color: '#D4AF37', fontSize: 24 }}>{formatPrice(property.price, currency)}</strong>
                  <span style={{ color: '#9ca3af', fontSize: 13 }}> / night</span>
                </p>
                <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Choose your dates<InfoButton topic="guestCalendar" /></h2>
                <AvailabilityCalendar
                  key={openMonth}
                  today={today}
                  ranges={unavailable}
                  start={dates.start}
                  end={dates.end}
                  onChange={(next) => { setError(''); setDates(next); }}
                />
                <div className="calendar-legend">
                  <span><i className="free" />Available</span>
                  <span><i className="taken" />Not available</span>
                  <span><i className="selected" />Your dates</span>
                </div>

                <p aria-live="polite" style={{ color: '#d1d5db', fontSize: 13, margin: '14px 0' }}>
                  {nights > 0
                    ? `${formatDateRange(dates.start, dates.end)} · ${nights} ${nights === 1 ? 'night' : 'nights'}`
                    : dates.start ? 'Now choose your check-out day.' : 'Choose your check-in day.'}
                </p>

                <label htmlFor="guests" style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Guests</label>
                <select id="guests" className="input-dark" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
                  {Array.from({ length: property.guests }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>

                {nights > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 16, color: '#d1d5db', fontSize: 14 }}>
                    <span>{formatPrice(property.price, currency)} × {nights}</span>
                    <strong style={{ color: '#D4AF37', fontSize: 17 }}>{formatPrice(nights * property.price, currency)}</strong>
                  </div>
                )}
                {error && <p role="alert" className="form-error">{error}</p>}

                <button type="button" className="btn-gold" onClick={book} disabled={!canBook || nights < 1 || busy || user === undefined} style={{ width: '100%', justifyContent: 'center', marginTop: 16 }}>
                  {!property.available ? 'Not Taking Bookings' : busy ? 'Sending...' : user ? 'Send Booking Request' : 'Sign In to Book'}
                </button>
                <p style={{ color: '#9ca3af', fontSize: 12, marginTop: 10, textAlign: 'center' }}>
                  {user && user.role !== 'guest' ? 'Only guest accounts can book a stay.' : 'No payment is taken. The host must accept first.'}
                </p>
              </>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
