'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

const demoAccounts = [
  { role: 'Guest', email: 'guest@residex.com', pass: 'guest123' },
  { role: 'Host', email: 'host@residex.com', pass: 'host123' },
  { role: 'Admin', email: 'admin@residex.com', pass: 'admin123' },
];

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgotInfo, setShowForgotInfo] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { user } = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(form),
      });

      if (user.role === 'guest') router.push('/guest/dashboard');
      else if (user.role === 'host') router.push('/host/dashboard');
      else router.push('/admin/dashboard');
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#080810', display: 'grid',
      gridTemplateColumns: '1fr 1fr', fontFamily: 'Inter, sans-serif',
    }}>
      {/* Left: Image Panel */}
      <div style={{ position: 'relative', overflow: 'hidden' }}>
        <img
          src="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1000&q=80"
          alt="Luxury property"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(8,8,16,0.5), rgba(8,8,16,0.2))' }} />
        <div style={{ position: 'absolute', bottom: 60, left: 48 }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
              <div style={{ width: 40, height: 40, background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#080810', fontSize: 18 }}>R</div>
              <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 24, fontWeight: 700, color: '#fff' }}>ResideX</span>
            </div>
          </Link>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 38, fontWeight: 700, color: '#fff', lineHeight: 1.3, marginBottom: 12 }}>
            Welcome<br />Back
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 15, maxWidth: 320, lineHeight: 1.7 }}>
            Sign in to access your personalized dashboard and continue your luxury journey.
          </p>
        </div>
      </div>

      {/* Right: Form */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 60px', background: '#080810' }}>
        <div style={{ width: '100%', maxWidth: 420 }}>

          <div style={{ marginBottom: 40 }}>
            <h1 style={{ fontSize: 30, fontWeight: 800, color: '#fff', marginBottom: 8 }}>Sign In</h1>
            <p style={{ color: '#6b7280', fontSize: 14 }}>Access your ResideX account</p>
          </div>

          {/* Demo hints (click to auto-fill) */}
          <div className="glass-card" style={{ padding: '14px 18px', marginBottom: 28, borderColor: 'rgba(212,175,55,0.3)' }}>
            <p style={{ color: '#D4AF37', fontSize: 12, fontWeight: 700, marginBottom: 8, letterSpacing: '0.05em' }}>
              🔑 DEMO CREDENTIALS (CLICK TO FILL)
            </p>
            {demoAccounts.map(c => (
              <div
                key={c.role}
                onClick={() => setForm({ email: c.email, password: c.pass })}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  marginBottom: 4, padding: '4px 6px', borderRadius: 6, cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
                onMouseOver={e => e.currentTarget.style.background = 'rgba(212,175,55,0.08)'}
                onMouseOut={e => e.currentTarget.style.background = 'transparent'}
              >
                <span className="badge badge-gold" style={{ fontSize: 10 }}>{c.role}</span>
                <span style={{ color: '#9ca3af', fontSize: 11 }}>{c.email} / {c.pass}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', color: '#9ca3af', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Email Address</label>
              <input
                type="email"
                className="input-dark"
                placeholder="you@example.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', color: '#9ca3af', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Password</label>
              <input
                type="password"
                className="input-dark"
                placeholder="Enter your password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
              <button
                type="button"
                onClick={() => setShowForgotInfo(!showForgotInfo)}
                style={{ background: 'none', border: 'none', color: '#D4AF37', fontSize: 13, cursor: 'pointer' }}
              >
                Forgot password?
              </button>
            </div>

            {showForgotInfo && (
              <div style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 20 }}>
                <p style={{ color: '#d1d5db', fontSize: 12, lineHeight: 1.5 }}>
                  You can use one of the demo accounts above or create a new account via Sign Up. Once signed in, you can change your password anytime from your Profile tab.
                </p>
              </div>
            )}

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 20 }}>
                <p style={{ color: '#f87171', fontSize: 13 }}>{error}</p>
              </div>
            )}

            <button
              type="submit"
              className="btn-gold"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center', fontSize: 15, padding: '14px', opacity: loading ? 0.8 : 1 }}>
              {loading ? '⏳ Signing in...' : 'Sign In →'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 28, color: '#6b7280', fontSize: 14 }}>
            Don't have an account?{' '}
            <Link href="/register" style={{ color: '#D4AF37', textDecoration: 'none', fontWeight: 600 }}>
              Create one free
            </Link>
          </p>

          <Link href="/" style={{ display: 'block', textAlign: 'center', marginTop: 16, color: '#4b5563', fontSize: 13, textDecoration: 'none' }}>
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
