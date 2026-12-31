'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import HostCalendarModal from '@/components/HostCalendarModal';
import HostPhotosModal from '@/components/HostPhotosModal';
import InfoButton from '@/components/InfoButton';
import NavTab from '@/components/NavTab';
import { apiFetch, averageRating, formatDateRange, formatMemberSince } from '@/lib/api';

const AMENITY_PRESETS = [
  'High-Speed Wi-Fi',
  'Air Conditioning',
  'Solar / Backup Power',
  'Free Parking',
  '24/7 Security',
  'Mountain View',
  'Equipped Kitchen',
  'Private Lawn',
];

const TAB_INFO = { overview: 'hostOverview', properties: 'hostProperties', bookings: 'hostBookings', earnings: 'hostEarnings', profile: 'hostProfile' };

export default function HostDashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState({ totalEarnings: 0, pendingPayout: 0, totalBookings: 0 });
  const [showAddModal, setShowAddModal] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [calendarFor, setCalendarFor] = useState(null);
  const [photosFor, setPhotosFor] = useState(null);
  const [newProp, setNewProp] = useState({
    title: '',
    location: '',
    description: '',
    amenities: ['High-Speed Wi-Fi', 'Solar / Backup Power', 'Free Parking'],
    price: '',
    beds: '',
    baths: '',
    guests: '',
    type: 'Villa',
    image: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', currentPassword: '', newPassword: '' });
  const [profileError, setProfileError] = useState('');

  const loadHostData = useCallback(async () => {
    const [propsRes, bookingsRes] = await Promise.all([
      apiFetch('/api/host/properties'),
      apiFetch('/api/bookings'),
    ]);
    setProperties(propsRes.properties || []);
    setSummary(propsRes.summary || { totalEarnings: 0, pendingPayout: 0, totalBookings: 0 });
    setBookings(bookingsRes.bookings || []);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const { user: me } = await apiFetch('/api/auth/me');
        if (!active) return;
        if (me.role !== 'host') {
          router.push('/login');
          return;
        }
        setUser(me);
        setProfileForm({ name: me.name || '', currentPassword: '', newPassword: '' });
        await loadHostData();
      } catch {
        router.push('/login');
      }
    }
    init();
    return () => { active = false; };
  }, [router, loadHostData]);

  const toggleNewAmenity = (item) => {
    setNewProp(prev => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter(a => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const handleAdd = async () => {
    setFormError('');
    if (!newProp.title || !newProp.location || !newProp.price) {
      setFormError('Please fill in Title, Location, and Price per Night.');
      return;
    }

    setSubmitting(true);
    try {
      const { property: created } = await apiFetch('/api/properties', {
        method: 'POST',
        body: JSON.stringify({
          title: newProp.title,
          location: newProp.location,
          description: newProp.description,
          amenities: newProp.amenities,
          price: Number(newProp.price),
          beds: Number(newProp.beds) || 1,
          baths: Number(newProp.baths) || 1,
          guests: Number(newProp.guests) || 2,
          type: newProp.type,
          image: newProp.image,
        }),
      });
      await loadHostData();
      setNewProp({
        title: '',
        location: '',
        description: '',
        amenities: ['High-Speed Wi-Fi', 'Solar / Backup Power', 'Free Parking'],
        price: '',
        beds: '',
        baths: '',
        guests: '',
        type: 'Villa',
        image: '',
      });
      setShowAddModal(false);
      setActiveTab('properties');
      setPhotosFor(created);
    } catch (err) {
      setFormError(err.message || 'Failed to add property.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!editModal) return;
    setFormError('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/properties/${editModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editModal.title,
          location: editModal.location,
          description: editModal.description,
          price: Number(editModal.price),
          beds: Number(editModal.beds),
          baths: Number(editModal.baths),
          guests: Number(editModal.guests),
          status: editModal.status,
        }),
      });
      await loadHostData();
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        setEditModal(null);
      }, 1200);
    } catch (err) {
      setFormError(err.message || 'Failed to update property.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
      await loadHostData();
      setDeleteConfirm(null);
    } catch (err) {
      alert(err.message || 'Failed to delete property.');
    }
  };

  const handleBookingDecision = async (bookingId, status) => {
    try {
      await apiFetch(`/api/bookings/${bookingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadHostData();
    } catch (err) {
      alert(err.message || 'Could not update booking status.');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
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
    }
  };

  const handleSignOut = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/');
  };

  const totalEarnings = Number(summary.totalEarnings || 0);
  const totalBookings = Number(summary.totalBookings || 0);
  const pendingPayout = Number(summary.pendingPayout || 0);
  const avgRating = averageRating(properties);

  if (!user) return <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ color: '#D4AF37' }}>Loading...</div></div>;

  return (
    <div className="dash-root" style={{ minHeight: '100vh', background: '#080810', display: 'flex', fontFamily: 'Inter, sans-serif' }}>

      {/* SIDEBAR */}
      <aside className="dash-sidebar" style={{ width: 240, background: '#0f0f1c', borderRight: '1px solid rgba(212,175,55,0.1)', display: 'flex', flexDirection: 'column', padding: '24px 16px', position: 'fixed', top: 0, left: 0, bottom: 0 }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32, padding: '0 8px' }}>
            <div style={{ width: 34, height: 34, background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#080810', fontSize: 16 }}>R</div>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, fontWeight: 700, color: '#fff' }}>ResideX</span>
          </div>
        </Link>

        <div style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.2)', borderRadius: 12, padding: '16px', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 15 }}>
              {user.avatar || (user.name ? user.name[0].toUpperCase() : 'H')}
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>{user.name || 'Host User'}</div>
              <span className="badge badge-gold" style={{ fontSize: 10 }}>🏡 Host</span>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <NavTab icon="📊" label="Overview" topic="hostOverview" active={activeTab === 'overview'} onSelect={() => setActiveTab('overview')} />
          <NavTab icon="🏡" label={`My Properties (${properties.length})`} topic="hostProperties" active={activeTab === 'properties'} onSelect={() => setActiveTab('properties')} />
          <NavTab icon="📅" label={`Bookings (${bookings.length})`} topic="hostBookings" active={activeTab === 'bookings'} onSelect={() => setActiveTab('bookings')} />
          <NavTab icon="💰" label="Earnings" topic="hostEarnings" active={activeTab === 'earnings'} onSelect={() => setActiveTab('earnings')} />
          <NavTab icon="👤" label="Profile" topic="hostProfile" active={activeTab === 'profile'} onSelect={() => setActiveTab('profile')} />
        </nav>

        <button onClick={handleSignOut}
          className="sidebar-link" style={{ marginTop: 16, color: '#ef4444', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 16 }}>
          <span>🚪</span><span>Sign Out</span>
        </button>
      </aside>

      {/* MAIN */}
      <main className="dash-main" style={{ marginLeft: 240, flex: 1, padding: '32px 40px' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#fff', marginBottom: 4 }}>
              {activeTab === 'overview' && '📊 Host Overview'}
              {activeTab === 'properties' && '🏡 My Properties'}
              {activeTab === 'bookings' && '📅 Booking Requests'}
              {activeTab === 'earnings' && '💰 Earnings'}
              {activeTab === 'profile' && '👤 My Profile'}
              <InfoButton topic={TAB_INFO[activeTab]} />
            </h1>
            <p style={{ color: '#6b7280', fontSize: 14 }}>Manage your properties and grow your hosting business</p>
          </div>
          {activeTab === 'properties' && (
            <button onClick={() => { setFormError(''); setShowAddModal(true); }} className="btn-gold">+ Add Property</button>
          )}
        </div>

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <>
            <div className="responsive-grid-4" style={{ marginBottom: 36 }}>
              {[
                { label: 'Total Properties', value: properties.length, icon: '🏡', change: `${properties.filter(p => p.status === 'Active').length} active`, topic: 'hostTotalProperties' },
                { label: 'Total Bookings', value: totalBookings, icon: '📅', change: `${bookings.filter(b => b.status === 'Pending').length} pending requests`, topic: 'hostTotalBookings' },
                { label: 'Confirmed Earnings', value: `$${totalEarnings.toLocaleString()}`, icon: '💰', change: 'Before commission', topic: 'hostConfirmedEarnings' },
                { label: 'Avg Rating', value: avgRating ? `${avgRating}★` : '—', icon: '⭐', change: avgRating ? 'From guest reviews' : 'No reviews yet', topic: 'hostRating' },
              ].map(s => (
                <div key={s.label} className="stat-card">
                  <div style={{ fontSize: 28, marginBottom: 10 }}>{s.icon}</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#D4AF37', marginBottom: 4 }}>{s.value}</div>
                  <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 4 }}>{s.label}<InfoButton topic={s.topic} /></div>
                  <div style={{ color: '#4ade80', fontSize: 11, fontWeight: 600 }}>{s.change}</div>
                </div>
              ))}
            </div>

            <h2 style={{ color: '#fff', fontWeight: 700, fontSize: 18, marginBottom: 20 }}>Your Properties<InfoButton topic="hostYourProperties" /></h2>
            <div className="responsive-grid-3">
              {properties.map(p => (
                <div key={p.id} className="glass-card" style={{ borderRadius: 14, overflow: 'hidden' }}>
                  <div style={{ height: 160, overflow: 'hidden' }}>
                    <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.4s' }} />
                  </div>
                  <div style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{p.title}<InfoButton topic="hostPropertyCard" title={p.title} /></h3>
                      <span className={`badge ${p.status === 'Active' ? 'badge-green' : 'badge-gold'}`} style={{ fontSize: 10 }}>{p.status}</span>
                    </div>
                    <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 12 }}>📍 {p.location}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#D4AF37', fontWeight: 700, fontSize: 14 }}>${p.price}/night</span>
                      <span style={{ color: '#6b7280', fontSize: 12 }}>{p.bookings} bookings</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* PROPERTIES */}
        {activeTab === 'properties' && (
          <div>
            {properties.length === 0 ? (
              <div className="glass-card" style={{ padding: 60, textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🏡</div>
                <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 8 }}>No Properties Yet</h3>
                <p style={{ color: '#9ca3af', marginBottom: 24 }}>Add your first property to start earning.</p>
                <button onClick={() => setShowAddModal(true)} className="btn-gold">+ Add First Property</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 20 }}>
                {properties.map(p => (
                  <div key={p.id} className="glass-card host-row" style={{ padding: '20px', display: 'flex', gap: 20, alignItems: 'center', borderRadius: 14 }}>
                    <div style={{ width: 110, height: 80, borderRadius: 10, overflow: 'hidden', flexShrink: 0 }}>
                      <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                        <h3 style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>{p.title}<InfoButton topic="hostPropertyCard" title={p.title} /></h3>
                        <span className={`badge ${p.status === 'Active' ? 'badge-green' : 'badge-gold'}`} style={{ fontSize: 10 }}>{p.status}</span>
                      </div>
                      <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 8 }}>📍 {p.location} · 🛏 {p.beds} · 🚿 {p.baths} · 👥 {p.guests}</p>
                      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                        <span style={{ color: '#D4AF37', fontWeight: 700, fontSize: 14 }}>${p.price}/night</span>
                        <span style={{ color: '#4ade80', fontSize: 13 }}>💰 Earned: ${Number(p.earnings || 0).toLocaleString()}</span>
                        <span style={{ color: '#9ca3af', fontSize: 13 }}>📅 {p.bookings} bookings</span>
                        {p.reviews_count > 0 && <span style={{ color: '#D4AF37', fontSize: 13 }}>★ {p.rating}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button onClick={() => setPhotosFor(p)} style={{ background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.3)', color: '#a78bfa', borderRadius: 8, padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>
                        🖼️ Photos
                      </button>
                      <button onClick={() => setCalendarFor(p)} style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60a5fa', borderRadius: 8, padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>
                        📅 Calendar
                      </button>
                      <button onClick={() => { setFormError(''); setEditModal({ ...p }); }} style={{ background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.3)', color: '#D4AF37', borderRadius: 8, padding: '8px 16px', fontSize: 13, cursor: 'pointer', transition: 'all 0.2s' }}>
                        ✏️ Edit
                      </button>
                      <button onClick={() => setDeleteConfirm(p.id)} style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 8, padding: '8px 16px', fontSize: 13, cursor: 'pointer', transition: 'all 0.2s' }}>
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="glass-card table-card">
            {bookings.length === 0 ? (
              <div style={{ padding: 48, textAlign: 'center', color: '#9ca3af' }}>No booking requests yet.</div>
            ) : (
              <table className="dark-table">
                <thead>
                  <tr><th>Guest</th><th>Property</th><th>Dates</th><th>Amount</th><th>Status<InfoButton topic="bookingStatus" /></th><th>Action</th></tr>
                </thead>
                <tbody>
                  {bookings.map(b => (
                    <tr key={b.id}>
                      <td>
                        <div style={{ color: '#fff', fontWeight: 600 }}>{b.guest_name}</div>
                        <div style={{ color: '#6b7280', fontSize: 11 }}>{b.booking_code}</div>
                      </td>
                      <td>{b.property}</td>
                      <td>{formatDateRange(b.checkin, b.checkout)}</td>
                      <td style={{ color: '#D4AF37', fontWeight: 700 }}>${Number(b.total_price).toLocaleString()}</td>
                      <td>
                        <span className={`badge ${b.status === 'Confirmed' ? 'badge-green' : b.status === 'Pending' ? 'badge-gold' : 'badge-red'}`}>
                          {b.status}
                        </span>
                      </td>
                      <td>
                        {b.status === 'Pending' ? (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              onClick={() => handleBookingDecision(b.id, 'Confirmed')}
                              style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#4ade80', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer' }}
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => handleBookingDecision(b.id, 'Declined')}
                              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer' }}
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: '#6b7280', fontSize: 12 }}>Processed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* EARNINGS */}
        {activeTab === 'earnings' && (
          <div>
            <div className="responsive-grid-3" style={{ marginBottom: 32 }}>
              {[
                { label: 'Total Confirmed Earnings', value: `$${totalEarnings.toLocaleString()}`, icon: '💰', color: '#D4AF37', topic: 'hostGross' },
                { label: 'Net Host Payout (88%)', value: `$${Math.round(totalEarnings * 0.88).toLocaleString()}`, icon: '📈', color: '#4ade80', topic: 'hostNet' },
                { label: 'Pending Requests Value', value: `$${pendingPayout.toLocaleString()}`, icon: '⏳', color: '#60a5fa', topic: 'hostPending' },
              ].map(s => (
                <div key={s.label} className="stat-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 32, marginBottom: 10 }}>{s.icon}</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: s.color, marginBottom: 4 }}>{s.value}</div>
                  <div style={{ color: '#9ca3af', fontSize: 14 }}>{s.label}<InfoButton topic={s.topic} /></div>
                </div>
              ))}
            </div>
            <div className="glass-card" style={{ padding: 24 }}>
              <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 20 }}>Earnings by Property<InfoButton topic="hostByProperty" /></h3>
              {properties.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <img src={p.image} alt={p.title} style={{ width: 50, height: 40, borderRadius: 8, objectFit: 'cover' }} />
                    <div>
                      <div style={{ color: '#fff', fontWeight: 600, fontSize: 14 }}>{p.title}</div>
                      <div style={{ color: '#9ca3af', fontSize: 12 }}>{p.bookings} bookings</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#D4AF37', fontWeight: 800, fontSize: 18 }}>${Number(p.earnings || 0).toLocaleString()}</div>
                    <div style={{ color: '#9ca3af', fontSize: 11 }}>Confirmed revenue</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROFILE */}
        {activeTab === 'profile' && (
          <div style={{ maxWidth: 520 }}>
            <div className="glass-card" style={{ padding: 32 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 32 }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 28 }}>
                  {user.avatar || (user.name ? user.name[0].toUpperCase() : 'H')}
                </div>
                <div>
                  <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>{user.name || 'Host User'}<InfoButton topic="hostProfile" /></h2>
                  <p style={{ color: '#9ca3af', fontSize: 13 }}>{user.email}</p>
                  <span className="badge badge-gold" style={{ marginTop: 4 }}>🏡 Host</span>
                </div>
              </div>
              {[
                { label: 'Full Name', val: user.name },
                { label: 'Email', val: user.email },
                { label: 'Properties Listed', val: properties.length },
                { label: 'Total Earnings', val: `$${totalEarnings.toLocaleString()}` },
                { label: 'Member Since', val: formatMemberSince(user.created_at) },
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

      {photosFor && <HostPhotosModal property={photosFor} onClose={() => setPhotosFor(null)} onChange={loadHostData} />}
      {calendarFor && <HostCalendarModal property={calendarFor} onClose={() => setCalendarFor(null)} />}

      {/* ADD PROPERTY MODAL */}
      {showAddModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowAddModal(false)}>
          <div className="glass-card" style={{ maxWidth: 560, width: '100%', padding: 36, maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 22 }}>+ Add New Property<InfoButton topic="hostAdd" /></h2>
              <button onClick={() => setShowAddModal(false)} aria-label="Close" style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 16 }}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: 14 }}>
              {[
                { label: 'Property Title *', key: 'title', type: 'text', placeholder: 'e.g. Margalla Hills Villa' },
                { label: 'Location *', key: 'location', type: 'text', placeholder: 'e.g. Islamabad, F-7' },
                { label: 'Price per Night (USD $) *', key: 'price', type: 'number', placeholder: 'e.g. 200' },
                { label: 'Bedrooms', key: 'beds', type: 'number', placeholder: '1' },
                { label: 'Bathrooms', key: 'baths', type: 'number', placeholder: '1' },
                { label: 'Max Guests', key: 'guests', type: 'number', placeholder: '2' },
                { label: 'Image URL (optional)', key: 'image', type: 'text', placeholder: 'https://...' },
              ].map(field => (
                <div key={field.key}>
                  <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{field.label}</label>
                  <input type={field.type} className="input-dark" placeholder={field.placeholder} value={newProp[field.key]} onChange={e => setNewProp({ ...newProp, [field.key]: e.target.value })} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Property Type</label>
                <select className="input-dark" value={newProp.type} onChange={e => setNewProp({ ...newProp, type: e.target.value })}>
                  {['Villa', 'Penthouse', 'Chalet', 'Estate', 'Bungalow', 'Apartment'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Description</label>
                <textarea
                  rows={3}
                  className="input-dark"
                  placeholder="Describe the property, views, neighborhood, and house highlights..."
                  value={newProp.description}
                  onChange={e => setNewProp({ ...newProp, description: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Amenities</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {AMENITY_PRESETS.map(item => {
                    const active = newProp.amenities.includes(item);
                    return (
                      <button
                        type="button"
                        key={item}
                        onClick={() => toggleNewAmenity(item)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          fontSize: 12,
                          cursor: 'pointer',
                          background: active ? 'rgba(212,175,55,0.2)' : 'rgba(255,255,255,0.04)',
                          color: active ? '#D4AF37' : '#9ca3af',
                          border: active ? '1px solid #D4AF37' : '1px solid rgba(255,255,255,0.1)',
                        }}
                      >
                        {active ? '✓ ' : '+ '}{item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            {formError && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', marginTop: 16 }}>
                <p style={{ color: '#f87171', fontSize: 13 }}>{formError}</p>
              </div>
            )}
            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <button onClick={() => setShowAddModal(false)} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
              <button onClick={handleAdd} disabled={submitting} className="btn-gold" style={{ flex: 1, justifyContent: 'center' }}>
                {submitting ? 'Saving...' : 'Add Property ✓'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditModal(null)}>
          <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: 36, maxHeight: '90vh', overflowY: 'auto' }}>
            {saved ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 50, marginBottom: 12 }}>✅</div>
                <h2 style={{ color: '#4ade80', fontWeight: 800 }}>Changes Saved!</h2>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 22 }}>✏️ Edit Property<InfoButton topic="hostEdit" /></h2>
                  <button onClick={() => setEditModal(null)} aria-label="Close" style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 16 }}>✕</button>
                </div>
                <div style={{ display: 'grid', gap: 14 }}>
                  {[
                    { label: 'Property Title', key: 'title', type: 'text' },
                    { label: 'Location', key: 'location', type: 'text' },
                    { label: 'Price per Night ($)', key: 'price', type: 'number' },
                    { label: 'Bedrooms', key: 'beds', type: 'number' },
                    { label: 'Bathrooms', key: 'baths', type: 'number' },
                    { label: 'Max Guests', key: 'guests', type: 'number' },
                  ].map(field => (
                    <div key={field.key}>
                      <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{field.label}</label>
                      <input type={field.type} className="input-dark" value={editModal[field.key]} onChange={e => setEditModal({ ...editModal, [field.key]: e.target.value })} />
                    </div>
                  ))}
                  <div>
                    <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Description</label>
                    <textarea rows={3} className="input-dark" value={editModal.description || ''} onChange={e => setEditModal({ ...editModal, description: e.target.value })} />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Status</label>
                    <select className="input-dark" value={editModal.status} onChange={e => setEditModal({ ...editModal, status: e.target.value })}>
                      <option>Active</option><option>Paused</option>
                    </select>
                  </div>
                </div>
                {formError && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', marginTop: 16 }}>
                    <p style={{ color: '#f87171', fontSize: 13 }}>{formError}</p>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                  <button onClick={() => setEditModal(null)} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
                  <button onClick={handleEdit} disabled={submitting} className="btn-gold" style={{ flex: 1, justifyContent: 'center' }}>
                    {submitting ? 'Saving...' : 'Save Changes ✓'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* DELETE CONFIRM */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setDeleteConfirm(null)}>
          <div className="glass-card" style={{ maxWidth: 400, width: '100%', padding: 36, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🗑️</div>
            <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20, marginBottom: 12 }}>Delete Property?</h2>
            <p style={{ color: '#9ca3af', fontSize: 14, marginBottom: 28 }}>This action cannot be undone. The property will be permanently removed.</p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setDeleteConfirm(null)} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>Keep It</button>
              <button onClick={() => handleDelete(deleteConfirm)} style={{ flex: 1, background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.5)', color: '#f87171', borderRadius: 8, padding: '12px', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>🗑️ Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {editProfileModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditProfileModal(false)}>
          <div className="glass-card" style={{ maxWidth: 440, width: '100%', padding: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>Edit Profile<InfoButton topic="editProfile" /></h2>
              <button onClick={() => setEditProfileModal(false)} aria-label="Close" style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#9ca3af', borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>✕</button>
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
              <button type="submit" className="btn-gold" style={{ width: '100%', justifyContent: 'center' }}>Save Changes ✓</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
