'use client';
import { useState, useEffect } from 'react';

export default function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem('residex_intro_shown');
      if (seen) return;
      setVisible(true);

      const fadeTimer = setTimeout(() => setFading(true), 950);
      const hideTimer = setTimeout(() => {
        sessionStorage.setItem('residex_intro_shown', '1');
        setVisible(false);
      }, 1450);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    } catch {
      // ignore sessionStorage errors
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'radial-gradient(circle at center, #141428 0%, #080810 70%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: fading ? 0 : 1,
        transition: 'opacity 0.5s ease',
        pointerEvents: fading ? 'none' : 'auto',
      }}
    >
      <div className="splash-logo-wrap" style={{ position: 'relative', marginBottom: 24 }}>
        <div
          className="splash-ring"
          style={{
            position: 'absolute',
            inset: -14,
            borderRadius: '28px',
            border: '1.5px solid rgba(212,175,55,0.45)',
          }}
        />
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: 22,
            background: 'linear-gradient(135deg, #D4AF37 0%, #f5d98a 55%, #b8892e 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Playfair Display, serif',
            fontSize: 44,
            fontWeight: 800,
            color: '#080810',
            boxShadow: '0 0 50px rgba(212,175,55,0.45)',
          }}
        >
          R
        </div>
      </div>

      <div style={{ textAlign: 'center' }} className="splash-text-in">
        <div
          style={{
            fontFamily: 'Playfair Display, serif',
            fontSize: 36,
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: '0.04em',
            marginBottom: 8,
          }}
        >
          Reside<span className="gold-text">X</span>
        </div>
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.28em',
            color: '#D4AF37',
            textTransform: 'uppercase',
          }}
        >
          Curated Luxury Stays · Pakistan
        </div>
      </div>
    </div>
  );
}
