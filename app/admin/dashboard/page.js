'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminCharts from '@/components/AdminCharts';
import InfoButton from '@/components/InfoButton';
import NavTab from '@/components/NavTab';
import { apiFetch, formatMemberSince } from '@/lib/api';

const TAB_INFO = { overview: 'adminOverview', hosts: 'adminHosts', guests: 'adminGuests', activity: 'adminActivity', reports: 'adminReports' };

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [hosts, setHosts] = useState([]);
  const [guests, setGuests] = useState([]);
  const [activities, setActivities] = useState([]);
  const [charts, setCharts] = useState(null);
  const [reports, setReports] = useState({
    grossRevenue: 0,
    commission: 0,
    totalBookings: 0,
    avgBookingValue: 0,
    totalProperties: 0,
    availabilityRate: 0,
  });
  const [deleteModal, setDeleteModal] = useState(null);
  const [searchHosts, setSearchHosts] = useState('');
  const [searchGuests, setSearchGuests] = useState('');

  const loadAdminOverview = useCallback(async () => {
    const data = await apiFetch('/api/admin/overview');
    setHosts(data.hosts || []);
    setGuests(data.guests || []);
    setActivities(data.activities || []);
    if (data.reports) setReports(data.reports);
    setCharts(data.charts);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const { user: me } = await apiFetch('/api/auth/me');
        if (!active) return;
        if (me.role !== 'admin') {
          router.push('/login');
          return;
        }
        setUser(me);
        await loadAdminOverview();
      } catch {
        router.push('/login');
      }
    }
    init();
    return () => { active = false; };
  }, [router, loadAdminOverview]);

  const handleDeleteUser = async (id) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
      await loadAdminOverview();
      setDeleteModal(null);
    } catch (err) {
      alert(err.message || 'Failed to remove user.');
    }
  };

  const handleToggleStatus = async (id, nextStatus) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadAdminOverview();
    } catch (err) {
      alert(err.message || 'Failed to update status.');
    }
  };

  const handleSignOut = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/');
  };

  const filteredHosts = hosts.filter(h =>
    h.name.toLowerCase().includes(searchHosts.toLowerCase()) ||
    h.email.toLowerCase().includes(searchHosts.toLowerCase())
  );
  const filteredGuests = guests.filter(g =>
    g.name.toLowerCase().includes(searchGuests.toLowerCase()) ||
    g.email.toLowerCase().includes(searchGuests.toLowerCase())
  );

  const totalRevenue = Number(reports.grossRevenue || 0);
  const totalBookings = Number(reports.totalBookings || 0);
  const totalProperties = Number(reports.totalProperties || 0);
  const ratedHosts = hosts.filter(h => h.rating);
  const avgHostRating = ratedHosts.length > 0
    ? `${(ratedHosts.reduce((sum, h) => sum + Number(h.rating), 0) / ratedHosts.length).toFixed(1)}★`
    : '—';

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

        <div style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '16px', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #ef4444, #f87171)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: 15 }}>A</div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>{user.name || 'Admin'}</div>
              <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 100, fontSize: 10, fontWeight: 600, color: '#f87171' }}>⚙️ Admin</span>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <NavTab icon="📊" label="Overview" topic="adminOverview" active={activeTab === 'overview'} onSelect={() => setActiveTab('overview')} />
          <NavTab icon="🏡" label={`Manage Hosts (${hosts.length})`} topic="adminHosts" active={activeTab === 'hosts'} onSelect={() => setActiveTab('hosts')} />
          <NavTab icon="👥" label={`Manage Guests (${guests.length})`} topic="adminGuests" active={activeTab === 'guests'} onSelect={() => setActiveTab('guests')} />
          <NavTab icon="📋" label="Activity Feed" topic="adminActivity" active={activeTab === 'activity'} onSelect={() => setActiveTab('activity')} />
          <NavTab icon="📈" label="Reports" topic="adminReports" active={activeTab === 'reports'} onSelect={() => setActiveTab('reports')} />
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
              {activeTab === 'overview' && '📊 Platform Overview'}
              {activeTab === 'hosts' && '🏡 Manage Hosts'}
              {activeTab === 'guests' && '👥 Manage Guests'}
              {activeTab === 'activity' && '📋 Activity Feed'}
              {activeTab === 'reports' && '📈 Platform Reports'}
              <InfoButton topic={TAB_INFO[activeTab]} />
            </h1>
            <p style={{ color: '#6b7280', fontSize: 14 }}>ResideX Admin Control Panel</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span className="badge badge-red" style={{ fontSize: 11 }}>⚙️ ADMIN ACCESS</span>
          </div>
        </div>

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <>
            <div className="responsive-grid-4" style={{ marginBottom: 36 }}>
              {[
                { label: 'Total Hosts', value: hosts.length, icon: '🏡', color: '#D4AF37', sub: `${hosts.filter(h => h.status === 'Active').length} active`, topic: 'adminTotalHosts' },
                { label: 'Total Guests', value: guests.length, icon: '👥', color: '#60a5fa', sub: 'registered users', topic: 'adminTotalGuests' },
                { label: 'Platform Commission', value: `$${Number(reports.commission || 0).toLocaleString()}`, icon: '💰', color: '#4ade80', sub: '12% of confirmed', topic: 'adminCommission' },
                { label: 'Total Bookings', value: totalBookings, icon: '📅', color: '#a78bfa', sub: 'all time', topic: 'adminTotalBookings' },
              ].map(s => (
                <div key={s.label} className="stat-card" style={{ position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 16, right: 16, fontSize: 28, opacity: 0.4 }}>{s.icon}</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: s.color, marginBottom: 6 }}>{s.value}</div>
                  <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 4 }}>{s.label}<InfoButton topic={s.topic} /></div>
                  <div style={{ color: '#6b7280', fontSize: 11 }}>{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="admin-columns">
              <div className="glass-card" style={{ padding: 24 }}>
                <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 20, fontSize: 16 }}>Top Hosts by Earnings<InfoButton topic="adminTopHosts" /></h3>
                {[...hosts].sort((a, b) => Number(b.earnings) - Number(a.earnings)).slice(0, 4).map((h, i) => (
                  <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, padding: '10px', borderRadius: 10, background: 'rgba(255,255,255,0.02)' }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', background: i === 0 ? 'linear-gradient(135deg, #D4AF37, #f5d98a)' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: i === 0 ? '#080810' : '#9ca3af', flexShrink: 0 }}>
                      {i + 1}
                    </div>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #b8892e)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 13, flexShrink: 0 }}>{h.avatar}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>{h.name}</div>
                      <div style={{ color: '#9ca3af', fontSize: 11 }}>{h.properties} properties · {h.bookings} bookings</div>
                    </div>
                    <div style={{ color: '#D4AF37', fontWeight: 800, fontSize: 14 }}>${Number(h.earnings).toLocaleString()}</div>
                  </div>
                ))}
              </div>

              <div className="glass-card" style={{ padding: 24 }}>
                <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 20, fontSize: 16 }}>Quick Stats<InfoButton topic="adminQuickStats" /></h3>
                {[
                  { label: 'Total Properties', value: totalProperties, color: '#D4AF37' },
                  { label: 'Active Hosts', value: hosts.filter(h => h.status === 'Active').length, color: '#4ade80' },
                  { label: 'Suspended Hosts', value: hosts.filter(h => h.status === 'Suspended').length, color: '#f87171' },
                  { label: 'Flagged Guests', value: guests.filter(g => g.status === 'Flagged').length, color: '#fb923c' },
                  { label: 'Avg Host Rating', value: avgHostRating, color: '#D4AF37' },
                  { label: 'Platform Commission (12%)', value: `$${Number(reports.commission || 0).toLocaleString()}`, color: '#4ade80' },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ color: '#9ca3af', fontSize: 13 }}>{item.label}</span>
                    <span style={{ color: item.color, fontWeight: 700, fontSize: 13 }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* HOSTS */}
        {activeTab === 'hosts' && (
          <div>
            <div style={{ marginBottom: 20 }}>
              <input className="input-dark" placeholder="🔍 Search hosts by name or email..." value={searchHosts} onChange={e => setSearchHosts(e.target.value)} style={{ maxWidth: 380 }} />
            </div>
            <div className="glass-card table-card">
              <table className="dark-table">
                <thead>
                  <tr><th>Host</th><th>Properties</th><th>Bookings</th><th>Earnings</th><th>Rating</th><th>Status<InfoButton topic={TAB_INFO[activeTab]} title="Account status" /></th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredHosts.map(h => (
                    <tr key={h.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#080810', fontSize: 13, flexShrink: 0 }}>{h.avatar}</div>
                          <div>
                            <div style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>{h.name}</div>
                            <div style={{ color: '#6b7280', fontSize: 11 }}>{h.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><span style={{ color: '#D4AF37', fontWeight: 700 }}>{h.properties}</span></td>
                      <td>{h.bookings}</td>
                      <td style={{ color: '#4ade80', fontWeight: 700 }}>${Number(h.earnings).toLocaleString()}</td>
                      <td style={{ color: '#D4AF37' }}>{h.rating ? `★ ${h.rating}` : '—'}</td>
                      <td><span className={`badge ${h.status === 'Active' ? 'badge-green' : 'badge-red'}`}>{h.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => handleToggleStatus(h.id, h.status === 'Active' ? 'Suspended' : 'Active')}
                            style={{ background: h.status === 'Active' ? 'rgba(251,146,60,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${h.status === 'Active' ? 'rgba(251,146,60,0.3)' : 'rgba(34,197,94,0.3)'}`, color: h.status === 'Active' ? '#fb923c' : '#4ade80', borderRadius: 6, padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>
                            {h.status === 'Active' ? '⏸ Suspend' : '▶ Activate'}
                          </button>
                          <button onClick={() => setDeleteModal({ type: 'host', data: h })}
                            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 6, padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: 600 }} aria-label={`Remove ${h.name}`}>
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* GUESTS */}
        {activeTab === 'guests' && (
          <div>
            <div style={{ marginBottom: 20 }}>
              <input className="input-dark" placeholder="🔍 Search guests..." value={searchGuests} onChange={e => setSearchGuests(e.target.value)} style={{ maxWidth: 380 }} />
            </div>
            <div className="glass-card table-card">
              <table className="dark-table">
                <thead>
                  <tr><th>Guest</th><th>Bookings</th><th>Total Spent</th><th>Joined</th><th>Status<InfoButton topic={TAB_INFO[activeTab]} title="Account status" /></th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredGuests.map(g => (
                    <tr key={g.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'linear-gradient(135deg, #60a5fa, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: 13 }}>{g.avatar}</div>
                          <div>
                            <div style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>{g.name}</div>
                            <div style={{ color: '#6b7280', fontSize: 11 }}>{g.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>{g.bookings}</td>
                      <td style={{ color: '#4ade80', fontWeight: 700 }}>${Number(g.spent).toLocaleString()}</td>
                      <td style={{ color: '#9ca3af' }}>{formatMemberSince(g.created_at)}</td>
                      <td><span className={`badge ${g.status === 'Active' ? 'badge-green' : 'badge-red'}`}>{g.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => handleToggleStatus(g.id, g.status === 'Active' ? 'Flagged' : 'Active')}
                            style={{ background: g.status === 'Active' ? 'rgba(251,146,60,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${g.status === 'Active' ? 'rgba(251,146,60,0.3)' : 'rgba(34,197,94,0.3)'}`, color: g.status === 'Active' ? '#fb923c' : '#4ade80', borderRadius: 6, padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}
                          >
                            {g.status === 'Active' ? '🚩 Flag' : '✓ Unflag'}
                          </button>
                          <button onClick={() => setDeleteModal({ type: 'guest', data: g })}
                            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 6, padding: '5px 12px', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                            🗑️ Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ACTIVITY */}
        {activeTab === 'activity' && (
          <div className="glass-card" style={{ padding: 24 }}>
            <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 24, fontSize: 16 }}>Latest Activity<InfoButton topic="adminActivity" /></h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {activities.map((a, i) => (
                <div key={a.id || i} style={{ display: 'flex', gap: 16, padding: '16px 0', borderBottom: i < activities.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                  <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
                    {a.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ color: '#d1d5db', fontSize: 14, lineHeight: 1.6 }}>{a.text}</p>
                    <span style={{ color: '#6b7280', fontSize: 12 }}>{a.created_at}</span>
                  </div>
                  <span className={`badge ${a.type === 'alert' ? 'badge-red' : a.type === 'booking' ? 'badge-green' : a.type === 'payout' ? 'badge-gold' : 'badge-blue'}`} style={{ fontSize: 10, alignSelf: 'flex-start', flexShrink: 0 }}>
                    {a.type.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REPORTS */}
        {activeTab === 'reports' && (
          <div>
            <div className="responsive-grid-3" style={{ marginBottom: 32 }}>
              {[
                { label: 'Confirmed Gross Revenue', value: `$${totalRevenue.toLocaleString()}`, change: 'Live from bookings', icon: '📈', topic: 'adminRevenue' },
                { label: 'Registered Users', value: String(hosts.length + guests.length), change: `${hosts.length} hosts · ${guests.length} guests`, icon: '👥', topic: 'adminUsers' },
                { label: 'Total Properties', value: String(totalProperties), change: `${reports.availabilityRate}% active`, icon: '🏡', topic: 'adminProperties' },
              ].map(s => (
                <div key={s.label} className="stat-card">
                  <div style={{ fontSize: 28, marginBottom: 12 }}>{s.icon}</div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#D4AF37', marginBottom: 6 }}>{s.value}</div>
                  <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 4 }}>{s.label}<InfoButton topic={s.topic} /></div>
                  <div style={{ color: '#4ade80', fontSize: 12, fontWeight: 700 }}>{s.change}</div>
                </div>
              ))}
            </div>

            {charts && <AdminCharts charts={charts} />}

            <div className="glass-card" style={{ padding: 28 }}>
              <h3 style={{ color: '#fff', fontWeight: 700, marginBottom: 24 }}>Platform Health Summary<InfoButton topic="adminHealth" /></h3>
              {[
                { metric: 'Total Platform Revenue (Gross)', value: `$${totalRevenue.toLocaleString()}` },
                { metric: 'ResideX Commission (12%)', value: `$${Number(reports.commission || 0).toLocaleString()}` },
                { metric: 'Average Confirmed Booking Value', value: `$${Number(reports.avgBookingValue || 0).toLocaleString()}` },
                { metric: 'Total Properties Listed', value: String(totalProperties) },
                { metric: 'Property Availability Rate', value: `${reports.availabilityRate}%` },
                { metric: 'Total Bookings Processed', value: String(totalBookings) },
              ].map(item => (
                <div key={item.metric} style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <span style={{ color: '#9ca3af', fontSize: 14 }}>{item.metric}</span>
                  <span style={{ color: '#D4AF37', fontWeight: 700, fontSize: 14 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* DELETE CONFIRM MODAL */}
      {deleteModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setDeleteModal(null)}>
          <div className="glass-card" style={{ maxWidth: 400, width: '100%', padding: 36, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20, marginBottom: 12 }}>Remove {deleteModal.type === 'host' ? 'Host' : 'Guest'}?</h2>
            <p style={{ color: '#9ca3af', fontSize: 14, marginBottom: 8 }}>
              <strong style={{ color: '#fff' }}>{deleteModal.data.name}</strong>
            </p>
            <p style={{ color: '#9ca3af', fontSize: 13, marginBottom: 28 }}>
              This will permanently remove this {deleteModal.type} and all associated data from the platform.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setDeleteModal(null)} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
              <button
                onClick={() => handleDeleteUser(deleteModal.data.id)}
                style={{ flex: 1, background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.5)', color: '#f87171', borderRadius: 8, padding: '12px', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>
                🗑️ Yes, Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
