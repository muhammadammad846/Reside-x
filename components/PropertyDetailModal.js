'use client';
import { useState, useEffect } from 'react';
import { apiFetch, formatPrice, parseAmenities } from '@/lib/api';

export default function PropertyDetailModal({ property, currency = 'USD', onClose, onBook }) {
  const [reviews, setReviews] = useState([]);
  const [bookedDates, setBookedDates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!property?.id) return;
    let active = true;
    setLoading(true);
    apiFetch(`/api/properties/${property.id}`)
      .then((data) => {
        if (!active) return;
        setReviews(data.reviews || []);
        setBookedDates(data.bookedDates || []);
      })
      .catch(() => {
        if (!active) return;
        setReviews([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [property?.id]);

  if (!property) return null;
  const amenities = parseAmenities(property.amenities);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="glass-card"
        style={{
          maxWidth: 740,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 0,
          borderRadius: 18,
        }}
      >
        {/* Hero Image */}
        <div style={{ position: 'relative', height: 280 }}>
          <img
            src={property.image}
            alt={property.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(8,8,16,0.92), transparent 55%)' }} />
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              background: 'rgba(8,8,16,0.8)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              borderRadius: 10,
              padding: '6px 12px',
              cursor: 'pointer',
              fontSize: 15,
            }}
          >
            ✕
          </button>
          <div style={{ position: 'absolute', bottom: 18, left: 24, right: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <span className="badge badge-gold">{property.tag || property.type}</span>
                <span className="badge badge-green">🛡️ Verified Host</span>
              </div>
              <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, color: '#fff' }}>
                {property.title}
              </h2>
              <p style={{ color: '#d1d5db', fontSize: 13 }}>📍 {property.location} · Hosted by {property.host || 'ResideX Host'}</p>
            </div>
            <div style={{ textAlign: 'right', background: 'rgba(8,8,16,0.85)', padding: '10px 16px', borderRadius: 12, border: '1px solid rgba(212,175,55,0.3)' }}>
              <div style={{ color: '#D4AF37', fontSize: 22, fontWeight: 800 }}>
                {formatPrice(property.price, currency)}
                <span style={{ color: '#9ca3af', fontSize: 12, fontWeight: 500 }}> / night</span>
              </div>
              <div style={{ color: '#fbbf24', fontSize: 12, marginTop: 2 }}>
                ★ {property.rating} · {property.reviews ?? reviews.length} reviews
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '24px 28px' }}>
          {/* Specs + Cancellation */}
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', paddingBottom: 18, borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: 18 }}>
            <span className="badge badge-blue">🛏 {property.beds} Bedrooms</span>
            <span className="badge badge-blue">🚿 {property.baths} Bathrooms</span>
            <span className="badge badge-blue">👥 Up to {property.guests} Guests</span>
            <span className="badge badge-green">✓ {property.cancellation_policy || 'Free cancellation up to 48 hours before check-in'}</span>
          </div>

          {/* Description */}
          <div style={{ marginBottom: 22 }}>
            <h3 style={{ color: '#D4AF37', fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
              About This Property
            </h3>
            <p style={{ color: '#d1d5db', fontSize: 14, lineHeight: 1.7 }}>
              {property.description || `Experience a luxury ${property.type?.toLowerCase()} stay in ${property.location}.`}
            </p>
          </div>

          {/* Amenities */}
          {amenities.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <h3 style={{ color: '#D4AF37', fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
                What This Place Offers
              </h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {amenities.map((a) => (
                  <span
                    key={a}
                    style={{
                      background: 'rgba(212,175,55,0.08)',
                      border: '1px solid rgba(212,175,55,0.2)',
                      color: '#e5e7eb',
                      fontSize: 12,
                      padding: '6px 12px',
                      borderRadius: 8,
                    }}
                  >
                    ✦ {a}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Booked Dates Notice */}
          {bookedDates.length > 0 && (
            <div style={{ marginBottom: 22, background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ color: '#93c5fd', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>📅 Upcoming Reserved Dates</div>
              <div style={{ color: '#d1d5db', fontSize: 12 }}>
                {bookedDates.map((d) => `${d.checkin} to ${d.checkout}`).join('  ·  ')}
              </div>
            </div>
          )}

          {/* Guest Reviews */}
          <div style={{ marginBottom: 24 }}>
            <h3 style={{ color: '#D4AF37', fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>
              Guest Reviews ({reviews.length})
            </h3>
            {loading ? (
              <p style={{ color: '#9ca3af', fontSize: 13 }}>Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p style={{ color: '#6b7280', fontSize: 13 }}>No reviews yet for this stay.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {reviews.map((r) => (
                  <div key={r.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg, #D4AF37, #f5d98a)', color: '#080810', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {r.guest_avatar || r.guest_name?.[0] || 'G'}
                        </div>
                        <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{r.guest_name}</span>
                      </div>
                      <span style={{ color: '#D4AF37', fontSize: 12 }}>{'★'.repeat(r.rating)}</span>
                    </div>
                    <p style={{ color: '#d1d5db', fontSize: 13, lineHeight: 1.5 }}>{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CTA */}
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={onClose} className="btn-outline" style={{ flex: 1, justifyContent: 'center' }}>
              Close
            </button>
            <button
              onClick={() => onBook(property)}
              disabled={property.available === false}
              className="btn-gold"
              style={{ flex: 2, justifyContent: 'center', opacity: property.available === false ? 0.5 : 1 }}
            >
              {property.available === false ? 'Currently Paused' : 'Reserve This Property →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
