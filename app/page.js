'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, formatPrice, parseAmenities } from '@/lib/api';
import PropertyDetailModal from '@/components/PropertyDetailModal';

const PAKISTAN_DESTINATIONS = [
  'Islamabad',
  'Lahore',
  'Karachi',
  'Hunza',
  'Murree',
  'Skardu',
  'Swat',
  'Naran',
];

const stats = [
  { value: '10,000+', label: 'Verified Stays' },
  { value: '25+', label: 'Cities Across Pakistan' },
  { value: '200K+', label: 'Happy Guests' },
  { value: '4.9★', label: 'Average Rating' },
];

const features = [
  {
    icon: '🔍',
    title: 'Smart Date & City Search',
    desc: 'Filter by Pakistani cities, travel dates, guest capacity, budget, and property type—with live availability checks.',
  },
  {
    icon: '🛡️',
    title: 'Verified Hosts & Properties',
    desc: 'Every host is verified and reviewed by real guests. Book villas, chalets, and penthouses with peace of mind.',
  },
  {
    icon: '💳',
    title: 'Transparent PKR & USD Pricing',
    desc: 'Switch seamlessly between Pakistani Rupees (Rs.) and USD with free cancellation options up to 48 hours.',
  },
  {
    icon: '🌟',
    title: 'Curated Luxury Standards',
    desc: 'Handpicked stays from Margalla Hills to Clifton and Hunza Valley—built with power backup and high-speed Wi-Fi.',
  },
];

const testimonials = [
  {
    name: 'Ayesha Khan',
    role: 'Islamabad · Frequent Traveler',
    avatar: 'AK',
    text: 'Booked a panoramic chalet in Hunza through ResideX for our family trip. Live availability, clear PKR pricing, and zero booking stress.',
    rating: 5,
  },
  {
    name: 'Omar Farooq',
    role: 'Karachi · Business Executive',
    avatar: 'OF',
    text: 'I travel weekly between Karachi, Lahore, and Islamabad. ResideX stays are cleaner, safer, and far better curated than standard hotel portals.',
    rating: 5,
  },
  {
    name: 'Zainab Raza',
    role: 'Lahore · Architect',
    avatar: 'ZR',
    text: 'Being able to inspect real amenities like solar backup, read verified guest reviews, and reserve in two clicks makes ResideX feel truly world-class.',
    rating: 5,
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [searchData, setSearchData] = useState({ location: '', checkin: '', checkout: '', guests: '' });
  const [activeFilter, setActiveFilter] = useState('All');
  const [sortBy, setSortBy] = useState('recommended');
  const [currency, setCurrency] = useState('PKR');
  const [properties, setProperties] = useState([]);
  const [loadingProps, setLoadingProps] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [detailProperty, setDetailProperty] = useState(null);

  const loadProperties = useCallback(async (typeFilter, searchQuery, guestsCount, checkin, checkout, sort) => {
    setLoadingProps(true);
    try {
      const params = new URLSearchParams({ includeUnavailable: 'false' });
      if (typeFilter && typeFilter !== 'All') params.set('type', typeFilter);
      if (searchQuery?.trim()) params.set('search', searchQuery.trim());
      if (guestsCount) params.set('guests', String(guestsCount));
      if (checkin && checkout && checkout > checkin) {
        params.set('checkin', checkin);
        params.set('checkout', checkout);
      }
      if (sort) params.set('sort', sort);
      const data = await apiFetch(`/api/properties?${params.toString()}`);
      setProperties(data.properties || []);
    } catch {
      setProperties([]);
    } finally {
      setLoadingProps(false);
    }
  }, []);

  useEffect(() => {
    const savedCur = typeof window !== 'undefined' ? localStorage.getItem('residex_currency') : null;
    if (savedCur === 'USD' || savedCur === 'PKR') setCurrency(savedCur);

    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    apiFetch('/api/auth/me')
      .then(res => setCurrentUser(res.user))
      .catch(() => setCurrentUser(null));
  }, []);

  useEffect(() => {
    loadProperties(activeFilter, searchData.location, searchData.guests, searchData.checkin, searchData.checkout, sortBy);
  }, [activeFilter, sortBy, loadProperties]);

  const toggleCurrency = (next) => {
    setCurrency(next);
    if (typeof window !== 'undefined') localStorage.setItem('residex_currency', next);
  };

  const handleSearchClick = () => {
    loadProperties(activeFilter, searchData.location, searchData.guests, searchData.checkin, searchData.checkout, sortBy);
    document.getElementById('properties')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleQuickLocation = (loc) => {
    setSearchData(prev => ({ ...prev, location: loc }));
    loadProperties(activeFilter, loc, searchData.guests, searchData.checkin, searchData.checkout, sortBy);
    document.getElementById('properties')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBookFromModal = (prop) => {
    if (currentUser?.role === 'guest') {
      const q = new URLSearchParams({ book: String(prop.id) });
      if (searchData.checkin) q.set('checkin', searchData.checkin);
      if (searchData.checkout) q.set('checkout', searchData.checkout);
      if (searchData.guests) q.set('guests', String(searchData.guests));
      router.push(`/guest/dashboard?${q.toString()}`);
    } else {
      router.push('/login');
    }
  };

  const dashboardHref = currentUser
    ? currentUser.role === 'admin'
      ? '/admin/dashboard'
      : currentUser.role === 'host'
        ? '/host/dashboard'
        : '/guest/dashboard'
    : '/login';

  const filters = ['All', 'Villa', 'Penthouse', 'Chalet', 'Estate', 'Bungalow', 'Apartment'];

  return (
    <div style={{ background: '#080810', minHeight: '100vh', fontFamily: 'Inter, sans-serif' }}>

      {/* ─── NAVBAR ─── */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        transition: 'all 0.3s',
        background: scrolled ? 'rgba(8,8,16,0.95)' : 'transparent',
        backdropFilter: scrolled ? 'blur(20px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(212,175,55,0.1)' : 'none',
        padding: '0 5%',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: '72px',
      }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: 38, height: 38, background: 'linear-gradient(135deg, #D4AF37, #f5d98a)',
              borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: 18, color: '#080810',
            }}>R</div>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, fontWeight: 700, color: '#fff' }}>
              Reside<span className="gold-text">X</span>
            </span>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
          {['Properties', 'How It Works', 'About', 'Contact'].map(item => (
            <a key={item} href={`#${item.toLowerCase().replace(/ /g, '-')}`} className="nav-link"
              style={{ color: '#d1d5db', fontSize: 14, fontWeight: 500, textDecoration: 'none' }}>
              {item}
            </a>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Currency Switcher */}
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

          {currentUser ? (
            <Link href={dashboardHref}>
              <button className="btn-gold" style={{ padding: '9px 20px', fontSize: 14 }}>
                {currentUser.name} →
              </button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <button className="btn-outline" style={{ padding: '9px 20px', fontSize: 14 }}>Sign In</button>
              </Link>
              <Link href="/register">
                <button className="btn-gold" style={{ padding: '9px 20px', fontSize: 14 }}>Get Started</button>
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* ─── HERO ─── */}
      <section style={{ position: 'relative', height: '100vh', minHeight: 720, overflow: 'hidden' }}>
        <img
          src="https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1600&q=80"
          alt="Luxury Villa"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div className="hero-overlay" style={{ position: 'absolute', inset: 0 }} />

        <div style={{
          position: 'relative', zIndex: 2, height: '100%',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', padding: '0 20px', paddingTop: '80px',
        }}>
          <div className="fade-in-up" style={{ marginBottom: 16 }}>
            <span className="badge badge-gold" style={{ fontSize: 11, letterSpacing: '0.15em' }}>
              ✦ PAKISTAN'S PREMIER LUXURY STAYS
            </span>
          </div>

          <h1 className="fade-in-up delay-100" style={{
            fontFamily: 'Playfair Display, serif',
            fontSize: 'clamp(40px, 7vw, 84px)',
            fontWeight: 700, color: '#fff', lineHeight: 1.1,
            marginBottom: 20, maxWidth: 900,
          }}>
            Discover Your
            <span className="gold-text"> Perfect</span>
            <br />Pakistani Escape
          </h1>

          <p className="fade-in-up delay-200" style={{
            fontSize: 18, color: 'rgba(255,255,255,0.75)',
            maxWidth: 590, lineHeight: 1.7, marginBottom: 42,
          }}>
            Curated villas, mountain chalets & seafront penthouses across Islamabad, Lahore, Karachi, Hunza, Skardu, and beyond.
          </p>

          {/* Search Box */}
          <div className="fade-in-up delay-300 glass-card" style={{
            display: 'flex', gap: 0, padding: '8px', borderRadius: 16,
            width: '100%', maxWidth: 880, flexWrap: 'wrap',
          }}>
            {[
              { label: '📍 Destination', key: 'location', placeholder: 'Islamabad, Hunza, Karachi...', type: 'text' },
              { label: '📅 Check In', key: 'checkin', placeholder: '', type: 'date' },
              { label: '📅 Check Out', key: 'checkout', placeholder: '', type: 'date' },
              { label: '👥 Guests', key: 'guests', placeholder: 'How many?', type: 'number' },
            ].map((field, i) => (
              <div key={field.key} style={{ flex: 1, minWidth: 160, padding: '0 12px', borderRight: i < 3 ? '1px solid rgba(212,175,55,0.15)' : 'none', textAlign: 'left' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#D4AF37', marginBottom: 4, letterSpacing: '0.05em' }}>
                  {field.label}
                </div>
                <input
                  type={field.type}
                  placeholder={field.placeholder}
                  min={field.type === 'number' ? 1 : undefined}
                  value={searchData[field.key]}
                  onChange={e => setSearchData({ ...searchData, [field.key]: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && handleSearchClick()}
                  style={{
                    background: 'transparent', border: 'none', outline: 'none',
                    color: '#fff', fontSize: 14, width: '100%', padding: '4px 0',
                    colorScheme: 'dark',
                  }}
                />
              </div>
            ))}
            <button onClick={handleSearchClick} className="btn-gold" style={{ borderRadius: 10, whiteSpace: 'nowrap', margin: '4px' }}>
              🔍 Search
            </button>
          </div>

          <div className="fade-in-up delay-400" style={{ marginTop: 22, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 780 }}>
            {PAKISTAN_DESTINATIONS.map(loc => (
              <button key={loc} onClick={() => handleQuickLocation(loc)}
                style={{
                  background: searchData.location.toLowerCase() === loc.toLowerCase() ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.08)',
                  border: searchData.location.toLowerCase() === loc.toLowerCase() ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 100, padding: '6px 16px',
                  color: searchData.location.toLowerCase() === loc.toLowerCase() ? '#D4AF37' : '#d1d5db',
                  fontSize: 13, cursor: 'pointer', transition: 'all 0.2s',
                }}
                onMouseOver={e => { e.target.style.borderColor = '#D4AF37'; e.target.style.color = '#D4AF37'; }}
                onMouseOut={e => {
                  if (searchData.location.toLowerCase() !== loc.toLowerCase()) {
                    e.target.style.borderColor = 'rgba(255,255,255,0.15)';
                    e.target.style.color = '#d1d5db';
                  }
                }}
              >
                📍 {loc}
              </button>
            ))}
          </div>
        </div>

        {/* Scroll indicator */}
        <div style={{ position: 'absolute', bottom: 26, left: '50%', transform: 'translateX(-50%)', textAlign: 'center' }}>
          <div style={{ width: 24, height: 40, border: '2px solid rgba(212,175,55,0.4)', borderRadius: 12, margin: '0 auto 8px', display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
            <div style={{ width: 3, height: 8, background: '#D4AF37', borderRadius: 2, animation: 'float 1.5s ease-in-out infinite' }} />
          </div>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, letterSpacing: '0.15em' }}>SCROLL</span>
        </div>
      </section>

      {/* ─── STATS ─── */}
      <section style={{ background: '#0f0f1c', borderTop: '1px solid rgba(212,175,55,0.1)', borderBottom: '1px solid rgba(212,175,55,0.1)', padding: '48px 5%' }}>
        <div className="responsive-grid-4" style={{ maxWidth: 1000, margin: '0 auto' }}>
          {stats.map(s => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 40, fontWeight: 700, color: '#D4AF37' }}>{s.value}</div>
              <div style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── PROPERTIES ─── */}
      <section id="properties" style={{ padding: '100px 5%' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <p className="section-label" style={{ marginBottom: 12 }}>✦ DISCOVER PAKISTAN</p>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 48, fontWeight: 700, color: '#fff', marginBottom: 16 }}>
              Featured <span className="gold-text">Properties</span>
            </h2>
            <p style={{ color: '#9ca3af', fontSize: 16, maxWidth: 520, margin: '0 auto' }}>
              Handpicked luxury stays across Pakistan—click any stay to inspect amenities, verified reviews, and live availability.
            </p>
          </div>

          {/* Filters + Sort */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {filters.map(f => (
                <button key={f} onClick={() => setActiveFilter(f)}
                  style={{
                    padding: '8px 20px', borderRadius: 100, fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                    background: activeFilter === f ? 'linear-gradient(135deg, #D4AF37, #f5d98a)' : 'rgba(21,21,37,0.8)',
                    color: activeFilter === f ? '#080810' : '#9ca3af',
                    border: activeFilter === f ? 'none' : '1px solid rgba(212,175,55,0.2)',
                  }}>
                  {f}
                </button>
              ))}
            </div>

            <select
              className="input-dark"
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              style={{ width: 210 }}
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="rating">Sort: Top Rated</option>
              <option value="price_asc">Sort: Price Low → High</option>
              <option value="price_desc">Sort: Price High → Low</option>
              <option value="newest">Sort: Newest Listings</option>
            </select>
          </div>

          {(searchData.location || searchData.guests || (searchData.checkin && searchData.checkout)) && (
            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <span style={{ color: '#9ca3af', fontSize: 13, marginRight: 12 }}>
                Showing available stays
                {searchData.location ? ` in "${searchData.location}"` : ''}
                {searchData.guests ? ` · ${searchData.guests}+ guests` : ''}
                {searchData.checkin && searchData.checkout ? ` · ${searchData.checkin} to ${searchData.checkout}` : ''}
              </span>
              <button
                onClick={() => {
                  setSearchData({ location: '', checkin: '', checkout: '', guests: '' });
                  loadProperties(activeFilter, '', '', '', '', sortBy);
                }}
                style={{ background: 'none', border: 'none', color: '#D4AF37', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Clear search
              </button>
            </div>
          )}

          {/* Grid */}
          {loadingProps ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: '#D4AF37' }}>Loading curated stays...</div>
          ) : properties.length === 0 ? (
            <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
              <p style={{ color: '#9ca3af', fontSize: 15 }}>No available properties matched your selected city, dates, or filters.</p>
            </div>
          ) : (
            <div className="responsive-grid-3">
              {properties.map((p, idx) => {
                const amenities = parseAmenities(p.amenities).slice(0, 2);
                return (
                  <div
                    key={p.id}
                    onClick={() => setDetailProperty(p)}
                    className="property-card glass-card"
                    style={{ borderRadius: 16, overflow: 'hidden', animationDelay: `${idx * 0.08}s` }}
                  >
                    <div className="card-image" style={{ height: 220, position: 'relative' }}>
                      <img src={p.image} alt={p.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', top: 12, left: 12 }}>
                        <span className="badge badge-gold" style={{ fontSize: 11 }}>{p.tag || p.type}</span>
                      </div>
                      <div style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(8,8,16,0.85)', backdropFilter: 'blur(8px)', borderRadius: 8, padding: '4px 10px' }}>
                        <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{formatPrice(p.price, currency)}</span>
                        <span style={{ color: '#9ca3af', fontSize: 11 }}>/night</span>
                      </div>
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(8,8,16,0.6) 0%, transparent 60%)' }} />
                    </div>
                    <div style={{ padding: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                        <div>
                          <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 17, marginBottom: 4 }}>{p.title}</h3>
                          <p style={{ color: '#9ca3af', fontSize: 13 }}>📍 {p.location}</p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ color: '#D4AF37', fontWeight: 700, fontSize: 14 }}>★ {p.rating}</div>
                          <div style={{ color: '#6b7280', fontSize: 12 }}>{p.reviews} reviews</div>
                        </div>
                      </div>
                      {amenities.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                          {amenities.map(a => (
                            <span key={a} style={{ fontSize: 11, color: '#d1d5db', background: 'rgba(255,255,255,0.05)', padding: '3px 8px', borderRadius: 6 }}>
                              {a}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ height: '1px', background: 'rgba(212,175,55,0.1)', margin: '14px 0' }} />
                      <div style={{ display: 'flex', gap: 16 }}>
                        {[
                          { icon: '🛏', val: `${p.beds} Beds` },
                          { icon: '🚿', val: `${p.baths} Baths` },
                          { icon: '👥', val: `${p.guests} Guests` },
                        ].map(item => (
                          <span key={item.val} style={{ color: '#9ca3af', fontSize: 12 }}>{item.icon} {item.val}</span>
                        ))}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailProperty(p);
                        }}
                        className="btn-gold"
                        style={{ width: '100%', marginTop: 16, justifyContent: 'center', fontSize: 14 }}
                      >
                        View Details & Book →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how-it-works" style={{ background: '#0f0f1c', padding: '100px 5%', borderTop: '1px solid rgba(212,175,55,0.1)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 70 }}>
            <p className="section-label" style={{ marginBottom: 12 }}>✦ PROCESS</p>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 48, fontWeight: 700, color: '#fff' }}>
              How <span className="gold-text">ResideX</span> Works
            </h2>
          </div>
          <div className="responsive-grid-3" style={{ gap: 32, position: 'relative' }}>
            {[
              { step: '01', title: 'Search & Compare', desc: 'Filter stays by city across Pakistan, travel dates, guest count, amenities, and transparent PKR or USD rates.', icon: '🔍' },
              { step: '02', title: 'Reserve With Confidence', desc: 'Inspect verified host profiles, guest reviews, and free cancellation policies before sending a booking request.', icon: '📋' },
              { step: '03', title: 'Check In & Review', desc: 'Enjoy a curated luxury stay with host confirmation, and share your verified star rating after your trip.', icon: '🌟' },
            ].map((item) => (
              <div key={item.step} className="glass-card" style={{ padding: '40px 32px', textAlign: 'center', position: 'relative' }}>
                <div style={{
                  width: 70, height: 70, background: 'rgba(212,175,55,0.1)', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 28,
                  border: '1px solid rgba(212,175,55,0.25)',
                }}>
                  {item.icon}
                </div>
                <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 48, fontWeight: 700, color: 'rgba(212,175,55,0.1)', position: 'absolute', top: 20, right: 24 }}>
                  {item.step}
                </div>
                <h3 style={{ color: '#fff', fontSize: 20, fontWeight: 700, marginBottom: 12 }}>{item.title}</h3>
                <p style={{ color: '#9ca3af', lineHeight: 1.7, fontSize: 14 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section id="about" style={{ padding: '100px 5%' }}>
        <div className="responsive-grid-2" style={{ maxWidth: 1280, margin: '0 auto', gap: 60, alignItems: 'center' }}>
          <div>
            <p className="section-label" style={{ marginBottom: 16 }}>✦ WHY CHOOSE US</p>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 48, fontWeight: 700, color: '#fff', lineHeight: 1.2, marginBottom: 20 }}>
              Built for <span className="gold-text">Modern</span><br />Hospitality in Pakistan
            </h2>
            <p style={{ color: '#9ca3af', fontSize: 16, lineHeight: 1.8, marginBottom: 40 }}>
              Combining the effortless discovery of Airbnb with the structured reliability of Booking.com—tailored for cities and northern retreats across Pakistan.
            </p>
            <Link href="/register">
              <button className="btn-gold">Start Exploring →</button>
            </Link>
          </div>
          <div className="responsive-grid-2" style={{ gap: 20 }}>
            {features.map(f => (
              <div key={f.title} className="glass-card" style={{ padding: '28px 24px', transition: 'all 0.3s' }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'rgba(212,175,55,0.4)'; e.currentTarget.style.transform = 'translateY(-4px)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'rgba(212,175,55,0.15)'; e.currentTarget.style.transform = 'translateY(0)'; }}>
                <div style={{ fontSize: 32, marginBottom: 14 }}>{f.icon}</div>
                <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 16, marginBottom: 8 }}>{f.title}</h3>
                <p style={{ color: '#9ca3af', fontSize: 13, lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TESTIMONIALS ─── */}
      <section style={{ background: '#0f0f1c', padding: '100px 5%', borderTop: '1px solid rgba(212,175,55,0.1)' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <p className="section-label" style={{ marginBottom: 12 }}>✦ TESTIMONIALS</p>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 48, fontWeight: 700, color: '#fff' }}>
              What Our <span className="gold-text">Guests Say</span>
            </h2>
          </div>
          <div className="responsive-grid-3" style={{ gap: 28 }}>
            {testimonials.map(t => (
              <div key={t.name} className="glass-card" style={{ padding: '32px', transition: 'all 0.3s' }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'rgba(212,175,55,0.35)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'rgba(212,175,55,0.15)'; }}>
                <div style={{ color: '#D4AF37', fontSize: 20, marginBottom: 16 }}>{'★'.repeat(t.rating)}</div>
                <p style={{ color: '#d1d5db', fontSize: 14, lineHeight: 1.8, marginBottom: 24, fontStyle: 'italic' }}>
                  "{t.text}"
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 14,
                  }}>{t.avatar}</div>
                  <div>
                    <div style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{t.name}</div>
                    <div style={{ color: '#9ca3af', fontSize: 12 }}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section style={{ padding: '100px 5%' }}>
        <div style={{ maxWidth: 800, margin: '0 auto', textAlign: 'center' }}>
          <div className="glass-card" style={{ padding: '80px 40px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -60, left: -60, width: 200, height: 200, background: 'radial-gradient(circle, rgba(212,175,55,0.15) 0%, transparent 70%)', borderRadius: '50%' }} />
            <div style={{ position: 'absolute', bottom: -60, right: -60, width: 200, height: 200, background: 'radial-gradient(circle, rgba(212,175,55,0.1) 0%, transparent 70%)', borderRadius: '50%' }} />
            <p className="section-label" style={{ marginBottom: 16 }}>✦ GET STARTED TODAY</p>
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 44, fontWeight: 700, color: '#fff', marginBottom: 16 }}>
              Ready to Find Your<br /><span className="gold-text">Dream Stay?</span>
            </h2>
            <p style={{ color: '#9ca3af', fontSize: 16, marginBottom: 40 }}>
              Book luxury stays across Pakistan or list your own property as a verified host.
            </p>
            <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/register">
                <button className="btn-gold" style={{ fontSize: 16, padding: '14px 36px' }}>Create Free Account →</button>
              </Link>
              <Link href="/login">
                <button className="btn-outline" style={{ fontSize: 16, padding: '14px 36px' }}>Sign In</button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer id="contact" style={{ background: '#0f0f1c', borderTop: '1px solid rgba(212,175,55,0.1)', padding: '60px 5% 30px' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 48, marginBottom: 48 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                <div style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#080810', fontSize: 16 }}>R</div>
                <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, fontWeight: 700, color: '#fff' }}>ResideX</span>
              </div>
              <p style={{ color: '#6b7280', fontSize: 13, lineHeight: 1.8, maxWidth: 280 }}>
                Pakistan's curated luxury rental platform—connecting travelers with verified villas, chalets, and urban penthouses.
              </p>
            </div>
            {[
              { title: 'Destinations', links: ['Islamabad', 'Lahore', 'Karachi', 'Hunza & Skardu'] },
              { title: 'Platform', links: ['Search Properties', 'Become a Host', 'Verified Stays', 'Guest Reviews'] },
              { title: 'Support', links: ['Help Center', 'Cancellation Policy', 'Privacy Policy', 'Terms of Service'] },
            ].map(col => (
              <div key={col.title}>
                <h4 style={{ color: '#D4AF37', fontWeight: 700, fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 20 }}>{col.title}</h4>
                {col.links.map(link => (
                  <a key={link} href="#properties" style={{ display: 'block', color: '#6b7280', fontSize: 13, marginBottom: 10, textDecoration: 'none', transition: 'color 0.2s' }}
                    onMouseOver={e => e.target.style.color = '#D4AF37'}
                    onMouseOut={e => e.target.style.color = '#6b7280'}>
                    {link}
                  </a>
                ))}
              </div>
            ))}
          </div>
          <hr className="gold-divider" style={{ opacity: 0.3 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 24, flexWrap: 'wrap', gap: 12 }}>
            <p style={{ color: '#4b5563', fontSize: 13 }}>© 2026 ResideX Pakistan. All rights reserved.</p>
            <div style={{ display: 'flex', gap: 20 }}>
              {['🐦 Twitter', '📸 Instagram', '💼 LinkedIn'].map(s => (
                <a key={s} href="#" style={{ color: '#4b5563', fontSize: 13, textDecoration: 'none', transition: 'color 0.2s' }}
                  onMouseOver={e => e.target.style.color = '#D4AF37'}
                  onMouseOut={e => e.target.style.color = '#4b5563'}>
                  {s}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Property Details Modal */}
      {detailProperty && (
        <PropertyDetailModal
          property={detailProperty}
          currency={currency}
          onClose={() => setDetailProperty(null)}
          onBook={handleBookFromModal}
        />
      )}
    </div>
  );
}
