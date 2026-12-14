'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, formatDateRange, formatMemberSince, formatPrice, parseAmenities } from '@/lib/api';
import PropertyDetailModal from '@/components/PropertyDetailModal';

function getDefaultDates() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date();
  end.setDate(end.getDate() + 4);
  return {
    checkin: start.toISOString().split('T')[0],
    checkout: end.toISOString().split('T')[0],
  };
}

function getNightsCount(checkin, checkout) {
  if (!checkin || !checkout) return 0;
  const diff = Math.round((new Date(checkout) - new Date(checkin)) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export default function GuestDashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('browse');
  const [currency, setCurrency] = useState('PKR');
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [sortBy, setSortBy] = useState('recommended');
  const [maxPrice, setMaxPrice] = useState(2000);
  const [detailProperty, setDetailProperty] = useState(null);
  const [bookingModal, setBookingModal] = useState(null);
  const [bookingForm, setBookingForm] = useState({ ...getDefaultDates(), guests: 2 });
  const [bookingError, setBookingError] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [booked, setBooked] = useState(false);
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', currentPassword: '', newPassword: '' });
  const [profileError, setProfileError] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  const loadDashboardData = useCallback(async () => {
    const [propsRes, bookingsRes, favsRes] = await Promise.all([
      apiFetch('/api/properties'),
      apiFetch('/api/bookings'),
      apiFetch('/api/favorites'),
    ]);
    setProperties(propsRes.properties || []);
    setBookings(bookingsRes.bookings || []);
    setFavorites(favsRes.favorites || []);
    setFavoriteIds(favsRes.favoriteIds || []);
    return propsRes.properties || [];
  }, []);

  useEffect(() => {
    const savedCur = typeof window !== 'undefined' ? localStorage.getItem('residex_currency') : null;
    if (savedCur === 'USD' || savedCur === 'PKR') setCurrency(savedCur);

    let active = true;
    async function init() {
      try {
        const { user: me } = await apiFetch('/api/auth/me');
        if (!active) return;
        if (me.role !== 'guest') {
          router.push('/login');
          return;
        }
        setUser(me);
        setProfileForm({ name: me.name || '', currentPassword: '', newPassword: '' });
        const loadedProps = await loadDashboardData();

        const params = new URLSearchParams(window.location.search);
        const bookId = Number(params.get('book'));
        if (bookId && loadedProps.length > 0) {
          const target = loadedProps.find(p => p.id === bookId && p.available);
          if (target) {
            const defaults = getDefaultDates();
            setBookingForm({
              checkin: params.get('checkin') || defaults.checkin,
              checkout: params.get('checkout') || defaults.checkout,
              guests: Number(params.get('guests')) || Math.min(2, target.guests || 2),
            });
            setBookingModal(target);
          }
        }
      } catch {
        router.push('/login');
      }
    }
    init();
    return () => { active = false; };
  }, [router, loadDashboardData]);

  const toggleCurrency = (next) => {
    setCurrency(next);
    if (typeof window !== 'undefined') localStorage.setItem('residex_currency', next);
  };

  const filtered = properties
    .filter(p =>
      (p.title.toLowerCase().includes(search.toLowerCase()) || p.location.toLowerCase().includes(search.toLowerCase())) &&
      (filterType === 'All' || p.type === filterType) &&
      Number(p.price) <= maxPrice
    )
    .sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price_desc') return Number(b.price) - Number(a.price);
      if (sortBy === 'rating') return Number(b.rating) - Number(a.rating);
      return 0;
    });

  const nights = getNightsCount(bookingForm.checkin, bookingForm.checkout);
  const estimatedTotal = bookingModal ? nights * Number(bookingModal.price) : 0;

  const handleOpenBook = (prop) => {
    setDetailProperty(null);
    setBookingError('');
    setBooked(false);
    setBookingForm({ ...getDefaultDates(), guests: Math.min(2, prop.guests || 2) });
    setBookingModal(prop);
  };

  const handleBook = async () => {
    if (!bookingModal) return;
    setBookingError('');
    if (nights < 1) {
      setBookingError('Please select a check-out date after check-in.');
      return;
    }

    setBookingSubmitting(true);
    try {
      await apiFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: bookingModal.id,
          checkin: bookingForm.checkin,
          checkout: bookingForm.checkout,
          guests: Number(bookingForm.guests),
        }),
      });
      await loadDashboardData();
      setBooked(true);
      setTimeout(() => {
        setBookingModal(null);
        setBooked(false);
        setActiveTab('bookings');
      }, 1400);
    } catch (err) {
      setBookingError(err.message || 'Failed to confirm booking.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await apiFetch(`/api/bookings/${bookingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Cancelled' }),
      });
      await loadDashboardData();
    } catch (err) {
      alert(err.message || 'Could not cancel booking.');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setReviewError('');
    setReviewSubmitting(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: reviewModal.property_id,
          rating: Number(reviewForm.rating),
          comment: reviewForm.comment,
        }),
      });
      await loadDashboardData();
      setReviewModal(null);
      setReviewForm({ rating: 5, comment: '' });
    } catch (err) {
      setReviewError(err.message || 'Failed to submit review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleToggleFavorite = async (propertyId) => {
    try {
      await apiFetch('/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ propertyId }),
      });
      const favsRes = await apiFetch('/api/favorites');
      setFavorites(favsRes.favorites || []);
      setFavoriteIds(favsRes.favoriteIds || []);
    } catch {
      // ignore transient error
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaving(true);
    try {
      const payload = { name: profileForm.name };
      if (profileForm.newPassword) {
        payload.currentPassword = profileForm.currentPassword;
        payload.newPassword = profileForm.newPassword;
      }
      const { user: updated } = await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setUser(updated);
      setProfileForm({ name: updated.name, currentPassword: '', newPassword: '' });
      setEditProfileModal(false);
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSignOut = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/');
  };

  const NavItem = ({ id, icon, label }) => (
    <button className={`sidebar-link ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
      <span style={{ fontSize: 18 }}>{icon}</span>
      <span>{label}</span>
    </button>
  );

  if (!user) return (
    <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#D4AF37', fontSize: 18 }}>Loading...</div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', fontFamily: 'Inter, sans-serif' }}>

      {/* ─── SIDEBAR ─── */}
      <aside style={{ width: 240, background: '#0f0f1c', borderRight: '1px solid rgba(212,175,55,0.1)', display: 'flex', flexDirection: 'column', padding: '24px 16px', position: 'fixed', top: 0, left: 0, bottom: 0 }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32, padding: '0 8px' }}>
            <div style={{ width: 34, height: 34, background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#080810', fontSize: 16 }}>R</div>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, fontWeight: 700, color: '#fff' }}>ResideX</span>
          </div>
        </Link>

        {/* User info */}
        <div style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.2)', borderRadius: 12, padding: '16px', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 15 }}>
              {user.avatar || (user.name ? user.name[0].toUpperCase() : 'G')}
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>{user.name || 'Guest User'}</div>
              <span className="badge badge-gold" style={{ fontSize: 10 }}>🏖️ Guest</span>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <NavItem id="browse" icon="🔍" label="Browse Properties" />
          <NavItem id="bookings" icon="📋" label={`My Bookings (${bookings.length})`} />
          <NavItem id="favorites" icon="❤️" label={`Saved (${favorites.length})`} />
          <NavItem id="profile" icon="👤" label="My Profile" />
        </nav>

        <button onClick={handleSignOut}
          className="sidebar-link" style={{ marginTop: 16, color: '#ef4444', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 16 }}>
          <span style={{ fontSize: 18 }}>🚪</span>
          <span>Sign Out</span>
        </button>
      </aside>

      {/* ─── MAIN CONTENT ─── */}
      <main style={{ marginLeft: 240, flex: 1, padding: '32px 40px' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#fff', marginBottom: 4 }}>
              {activeTab === 'browse' && '🔍 Browse Stays Across Pakistan'}
              {activeTab === 'bookings' && '📋 My Bookings'}
              {activeTab === 'favorites' && '❤️ Saved Properties'}
              {activeTab === 'profile' && '👤 My Profile'}
            </h1>
            <p style={{ color: '#6b7280', fontSize: 14 }}>Welcome back, {user.name || 'Guest'}!</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', background: 'rgba(21,21,37,0.85)', border: '1px solid rgba(212,175,55,0.25)', borderRadius: 8, padding: 3 }}>
              {['PKR', 'USD'].map(cur => (
                <button
                  key={cur}
                  onClick={() => toggleCurrency(cur)}
                  style={{
                    background: currency === cur ? '#D4AF37' : 'transparent',
                    color: currency === cur ? '#080810' : '#9ca3af',
                    border: 'none',
                    borderRadius: 6,
                    padding: '5px 10px',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {cur === 'PKR' ? '🇵🇰 PKR' : '🇺🇸 USD'}
                </button>
              ))}
            </div>
            <span style={{ color: '#D4AF37', fontSize: 13, fontWeight: 600 }}>ResideX Guest Portal</span>
          </div>
        </div>

        {/* ── BROWSE TAB ── */}
        {activeTab === 'browse' && (
          <>
            {/* Filters */}
            <div className="glass-card" style={{ padding: '20px 24px', marginBottom: 20, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="input-dark"
                placeholder="🔍  Search city or property (e.g. Islamabad, Hunza, Karachi)..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ flex: 2, minWidth: 220 }}
              />
              <select
                className="input-dark"
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                style={{ flex: 1, minWidth: 130 }}>
                {['All', 'Villa', 'Penthouse', 'Chalet', 'Estate', 'Bungalow', 'Apartment'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select
                className="input-dark"
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                style={{ flex: 1, minWidth: 150 }}>
                <option value="recommended">Recommended</option>
                <option value="rating">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: '#9ca3af', fontSize: 12 }}>Max Price</span>
                  <span style={{ color: '#D4AF37', fontSize: 12, fontWeight: 700 }}>{formatPrice(maxPrice, currency)}/night</span>
                </div>
                <input type="range" min={100} max={2000} step={25} value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#D4AF37' }} />
              </div>
            </div>

            {/* Quick Pakistan City Chips */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
              {['All Cities', 'Islamabad', 'Lahore', 'Karachi', 'Hunza', 'Murree', 'Skardu', 'Swat', 'Naran'].map(city => {
                const isSelected = (city === 'All Cities' && search === '') || search.toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    onClick={() => setSearch(city === 'All Cities' ? '' : city)}
                    style={{
                      padding: '5px 14px',
                      borderRadius: 100,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(212,175,55,0.2)' : 'rgba(21,21,37,0.7)',
                      color: isSelected ? '#D4AF37' : '#9ca3af',
                      border: isSelected ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    {city}
                  </button>
                );
              })}
            </div>

            <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 20 }}>Showing {filtered.length} properties</p>

            {/* Grid */}
            <div className="responsive-grid-3">
              {filtered.map(p => {
                const isFav = favoriteIds.includes(p.id);
                const amenities = parseAmenities(p.amenities).slice(0, 2);
                return (
                  <div key={p.id} className="property-card glass-card" style={{ borderRadius: 16, overflow: 'hidden' }} onClick={() => setDetailProperty(p)}>
                    <div className="card-image" style={{ height: 190, position: 'relative' }}>
                      <img src={p.image} alt={p.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(p.id);
                          }}
                          title={isFav ? 'Remove from saved' : 'Save property'}
                          style={{ background: 'rgba(8,8,16,0.85)', border: '1px solid rgba(212,175,55,0.3)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer', fontSize: 14 }}
                        >
                          {isFav ? '❤️' : '🤍'}
                        </button>
                        <div style={{ background: 'rgba(8,8,16,0.85)', borderRadius: 8, padding: '4px 10px' }}>
                          <span style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>{formatPrice(p.price, currency)}</span>
                          <span style={{ color: '#9ca3af', fontSize: 11 }}>/night</span>
                        </div>
                      </div>
                      <div style={{ position: 'absolute', top: 10, left: 10 }}>
                        <span className={`badge ${p.available ? 'badge-green' : 'badge-red'}`} style={{ fontSize: 10 }}>
                          {p.available ? '✓ Available' : '✗ Paused'}
                        </span>
                      </div>
                    </div>
                    <div style={{ padding: '18px' }}>
                      <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{p.title}</h3>
                      <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 8 }}>📍 {p.location} · Host: {p.host}</p>
                      {amenities.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                          {amenities.map(a => (
                            <span key={a} style={{ fontSize: 10, color: '#d1d5db', background: 'rgba(255,255,255,0.05)', padding: '2px 7px', borderRadius: 5 }}>
                              {a}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                        <span style={{ color: '#9ca3af', fontSize: 11 }}>🛏 {p.beds}</span>
                        <span style={{ color: '#9ca3af', fontSize: 11 }}>🚿 {p.baths}</span>
                        <span style={{ color: '#9ca3af', fontSize: 11 }}>👥 {p.guests}</span>
                        <span style={{ color: '#D4AF37', fontSize: 11, marginLeft: 'auto' }}>★ {p.rating} ({p.reviews})</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailProperty(p);
                          }}
                          className="btn-outline"
                          style={{ padding: '9px 12px', fontSize: 12 }}
                        >
                          Details
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (p.available) handleOpenBook(p);
                          }}
                          className={p.available ? 'btn-gold' : ''}
                          disabled={!p.available}
                          style={{
                            flex: 1, justifyContent: 'center', fontSize: 13, padding: '10px',
                            background: p.available ? undefined : 'rgba(21,21,37,0.8)',
                            color: p.available ? undefined : '#6b7280',
                            border: p.available ? 'none' : '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 8, cursor: p.available ? 'pointer' : 'not-allowed',
                            display: 'flex', alignItems: 'center',
                          }}>
                          {p.available ? 'Book Now →' : 'Unavailable'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ── BOOKINGS TAB ── */}
        {activeTab === 'bookings' && (
          <div>
            {bookings.length === 0 ? (
              <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
                <p style={{ color: '#9ca3af', marginBottom: 16 }}>You haven't made any bookings yet.</p>
                <button onClick={() => setActiveTab('browse')} className="btn-gold">Browse Properties →</button>
              </div>
            ) : (
              <div className="glass-card" style={{ overflow: 'hidden' }}>
                <table className="dark-table">
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Property</th>
                      <th>Dates</th>
                      <th>Nights</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map(b => (
                      <tr key={b.id}>
                        <td style={{ color: '#D4AF37', fontWeight: 700 }}>{b.booking_code}</td>
                        <td style={{ color: '#fff' }}>{b.property}</td>
                        <td>{formatDateRange(b.checkin, b.checkout)}</td>
                        <td>{b.nights}</td>
                        <td style={{ color: '#D4AF37', fontWeight: 700 }}>{formatPrice(b.total_price, currency)}</td>
                        <td>
                          <span className={`badge ${b.status === 'Confirmed' ? 'badge-green' : b.status === 'Pending' ? 'badge-gold' : 'badge-red'}`}>
                            {b.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            {b.status === 'Confirmed' && (
                              <button
                                onClick={() => {
                                  setReviewError('');
                                  setReviewForm({ rating: 5, comment: '' });
                                  setReviewModal(b);
                                }}
                                style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.35)', color: '#D4AF37', borderRadius: 6, padding: '5px 10px', fontSize: 12, cursor: 'pointer' }}
                              >
                                ⭐ Review
                              </button>
                            )}
                            {['Pending', 'Confirmed'].includes(b.status) ? (
                              <button
                                onClick={() => handleCancelBooking(b.id)}
                                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer' }}
                              >
                                Cancel
                              </button>
                            ) : (
                              <span style={{ color: '#6b7280', fontSize: 12 }}>Closed</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── FAVORITES TAB ── */}
        {activeTab === 'favorites' && (
          favorites.length === 0 ? (
            <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
              <p style={{ color: '#9ca3af', marginBottom: 16 }}>No saved properties yet. Click the heart icon on any property to save it.</p>
              <button onClick={() => setActiveTab('browse')} className="btn-gold">Explore Stays →</button>
            </div>
          ) : (
            <div className="responsive-grid-3">
              {favorites.map(p => (
                <div key={p.id} className="property-card glass-card" style={{ borderRadius: 16, overflow: 'hidden' }} onClick={() => setDetailProperty(p)}>
                  <div className="card-image" style={{ height: 180, position: 'relative' }}>
                    <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFavorite(p.id);
                      }}
                      style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(8,8,16,0.85)', border: '1px solid rgba(212,175,55,0.3)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer' }}
                    >
                      ❤️
                    </button>
                  </div>
                  <div style={{ padding: '16px' }}>
                    <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{p.title}</h3>
                    <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 10 }}>📍 {p.location}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#D4AF37', fontWeight: 700 }}>{formatPrice(p.price, currency)}/night</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (p.available) handleOpenBook(p);
                        }}
                        disabled={!p.available}
                        className="btn-gold"
                        style={{ fontSize: 12, padding: '7px 14px' }}
                      >
                        {p.available ? 'Book' : 'Paused'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* ── PROFILE TAB ── */}
        {activeTab === 'profile' && (
          <div style={{ maxWidth: 520 }}>
            <div className="glass-card" style={{ padding: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 32 }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 28 }}>
                  {user.avatar || (user.name ? user.name[0].toUpperCase() : 'G')}
                </div>
                <div>
                  <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>{user.name || 'Guest User'}</h2>
                  <p style={{ color: '#9ca3af', fontSize: 13 }}>{user.email}</p>
                  <span className="badge badge-gold" style={{ marginTop: 4 }}>🏖️ Guest</span>
                </div>
              </div>
              {[
                { label: 'Full Name', val: user.name },
                { label: 'Email', val: user.email },
                { label: 'Member Since', val: formatMemberSince(user.created_at) },
                { label: 'Total Bookings', val: String(bookings.length) },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <span style={{ color: '#9ca3af', fontSize: 13 }}>{item.label}</span>
                  <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{item.val}</span>
                </div>
              ))}
              <button onClick={() => { setProfileError(''); setEditProfileModal(true); }} className="btn-gold" style={{ marginTop: 24, width: '100%', justifyContent: 'center' }}>
                Edit Profile
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ─── PROPERTY DETAIL MODAL ─── */}
      {detailProperty && (
        <PropertyDetailModal
          property={detailProperty}
          currency={currency}
          onClose={() => setDetailProperty(null)}
          onBook={handleOpenBook}
        />
      )}

      {/* ─── BOOKING MODAL ─── */}
      {bookingModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setBookingModal(null)}>
          <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: '36px' }}>
            {booked ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 60, marginBottom: 16 }}>🎉</div>
                <h2 style={{ color: '#D4AF37', fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Booking Submitted!</h2>
                <p style={{ color: '#9ca3af' }}>Your reservation request at {bookingModal.title} has been saved.</p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                  <div>
                    <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20, marginBottom: 4 }}>Reserve Stay</h2>
                    <p style={{ color: '#D4AF37', fontSize: 14, fontWeight: 600 }}>{bookingModal.title}</p>
                    <p style={{ color: '#9ca3af', fontSize: 13 }}>📍 {bookingModal.location}</p>
                  </div>
                  <button onClick={() => setBookingModal(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 16 }}>✕</button>
                </div>
                <div style={{ marginBottom: 14 }}>
                  <span className="badge badge-green" style={{ fontSize: 11 }}>✓ {bookingModal.cancellation_policy || 'Free cancellation up to 48 hours before check-in'}</span>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Check In</label>
                  <input type="date" className="input-dark" value={bookingForm.checkin} onChange={e => setBookingForm({ ...bookingForm, checkin: e.target.value })} style={{ colorScheme: 'dark' }} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Check Out</label>
                  <input type="date" className="input-dark" value={bookingForm.checkout} onChange={e => setBookingForm({ ...bookingForm, checkout: e.target.value })} style={{ colorScheme: 'dark' }} />
                </div>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                    Number of Guests (Max {bookingModal.guests})
                  </label>
                  <input type="number" className="input-dark" min={1} max={bookingModal.guests} value={bookingForm.guests} onChange={e => setBookingForm({ ...bookingForm, guests: e.target.value })} />
                </div>
                <div className="stat-card" style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#9ca3af', fontSize: 14 }}>
                    {formatPrice(bookingModal.price, currency)} × {nights} {nights === 1 ? 'night' : 'nights'}
                  </span>
                  <span style={{ color: '#D4AF37', fontWeight: 800, fontSize: 16 }}>
                    {formatPrice(estimatedTotal, currency)}
                  </span>
                </div>
                {bookingError && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
                    <p style={{ color: '#f87171', fontSize: 13 }}>{bookingError}</p>
                  </div>
                )}
                <button onClick={handleBook} disabled={bookingSubmitting} className="btn-gold" style={{ width: '100%', justifyContent: 'center', padding: '14px', fontSize: 15 }}>
                  {bookingSubmitting ? 'Submitting...' : 'Confirm Booking →'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─── WRITE REVIEW MODAL ─── */}
      {reviewModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setReviewModal(null)}>
          <div className="glass-card" style={{ maxWidth: 440, width: '100%', padding: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>⭐ Rate Your Stay</h2>
                <p style={{ color: '#D4AF37', fontSize: 13 }}>{reviewModal.property}</p>
              </div>
              <button onClick={() => setReviewModal(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>✕</button>
            </div>
            <form onSubmit={handleSubmitReview}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Rating</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                      style={{
                        flex: 1,
                        padding: '8px',
                        borderRadius: 8,
                        border: reviewForm.rating >= star ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.1)',
                        background: reviewForm.rating >= star ? 'rgba(212,175,55,0.2)' : 'rgba(255,255,255,0.03)',
                        color: reviewForm.rating >= star ? '#D4AF37' : '#6b7280',
                        fontSize: 16,
                        cursor: 'pointer',
                      }}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Your Review</label>
                <textarea
                  rows={4}
                  className="input-dark"
                  placeholder="Share what you loved about the location, host, and amenities..."
                  value={reviewForm.comment}
                  onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })}
                  required
                />
              </div>
              {reviewError && (
                <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
                  <p style={{ color: '#f87171', fontSize: 13 }}>{reviewError}</p>
                </div>
              )}
              <button type="submit" disabled={reviewSubmitting} className="btn-gold" style={{ width: '100%', justifyContent: 'center' }}>
                {reviewSubmitting ? 'Submitting...' : 'Submit Verified Review ✓'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── EDIT PROFILE MODAL ─── */}
      {editProfileModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditProfileModal(false)}>
          <div className="glass-card" style={{ maxWidth: 440, width: '100%', padding: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>Edit Profile</h2>
              <button onClick={() => setEditProfileModal(false)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>✕</button>
            </div>
            <form onSubmit={handleSaveProfile}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Full Name</label>
                <input type="text" className="input-dark" value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} required />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Current Password (only to change password)</label>
                <input type="password" className="input-dark" value={profileForm.currentPassword} onChange={e => setProfileForm({ ...profileForm, currentPassword: e.target.value })} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>New Password (optional)</label>
                <input type="password" className="input-dark" value={profileForm.newPassword} onChange={e => setProfileForm({ ...profileForm, newPassword: e.target.value })} />
              </div>
              {profileError && (
                <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
                  <p style={{ color: '#f87171', fontSize: 13 }}>{profileError}</p>
                </div>
              )}
              <button type="submit" disabled={profileSaving} className="btn-gold" style={{ width: '100%', justifyContent: 'center' }}>
                {profileSaving ? 'Saving...' : 'Save Changes ✓'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
