'use client';
import { useCallback, useEffect, useState } from 'react';
import AvailabilityCalendar from '@/components/AvailabilityCalendar';
import InfoButton from '@/components/InfoButton';
import { apiFetch, formatDateRange, localDate } from '@/lib/api';
import { addDays } from '@/lib/dates';

// Blocks are stored with the first free day as their end. Hosts see the last blocked day.
const blockLabel = ({ start, end }) => formatDateRange(start, addDays(end, -1));

export default function HostCalendarModal({ property, onClose }) {
  const [blocks, setBlocks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selection, setSelection] = useState({ start: '', end: '' });
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const url = `/api/properties/${property.id}/blocks`;

  const load = useCallback(async () => {
    const data = await apiFetch(url);
    setBlocks(data.blocks);
    setBookings(data.bookings);
  }, [url]);

  useEffect(() => {
    load().catch((err) => setError(err.message)).finally(() => setBusy(false));
  }, [load]);

  const run = async (action) => {
    setError('');
    setBusy(true);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const block = () => run(async () => {
    const last = selection.end || selection.start;
    await apiFetch(url, { method: 'POST', body: JSON.stringify({ start: selection.start, end: addDays(last, 1), note }) });
    setSelection({ start: '', end: '' });
    setNote('');
  });
  const unblock = (id) => run(() => apiFetch(`${url}/${id}`, { method: 'DELETE' }));

  const ranges = [
    ...bookings.map((b) => ({ ...b, kind: 'booked' })),
    ...blocks.map((b) => ({ ...b, kind: 'blocked' })),
  ];

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="glass-card" role="dialog" aria-modal="true" aria-label={`Calendar for ${property.title}`} style={{ maxWidth: 480, width: '100%', padding: 28, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
          <div>
            <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>📅 Calendar<InfoButton topic="hostCalendar" /></h2>
            <p style={{ color: '#D4AF37', fontSize: 13 }}>{property.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="info-popup-x">✕</button>
        </div>

        <AvailabilityCalendar mode="days" today={localDate()} ranges={ranges} start={selection.start} end={selection.end} onChange={setSelection} />
        <div className="calendar-legend">
          <span><i className="booked" />Booked</span>
          <span><i className="blocked" />Blocked by you</span>
          <span><i className="selected" />Selected</span>
        </div>

        {selection.start ? (
          <div style={{ marginTop: 16 }}>
            <label htmlFor="block-note" style={{ display: 'block', color: '#9ca3af', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Note, only you see it (optional)</label>
            <input id="block-note" className="input-dark" maxLength={100} placeholder="e.g. Repairs" value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="button" className="btn-gold" disabled={busy} onClick={block} style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}>
              Block {formatDateRange(selection.start, selection.end || selection.start)}
            </button>
          </div>
        ) : (
          <p style={{ color: '#9ca3af', fontSize: 13, marginTop: 16 }}>Click the first and last day you want to block. For one day, click it once.</p>
        )}
        {error && <p role="alert" className="form-error">{error}</p>}

        {blocks.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Blocked dates</h3>
            {blocks.map((b) => (
              <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.06)', color: '#d1d5db', fontSize: 13 }}>
                <span>{blockLabel(b)}{b.note && <span style={{ color: '#9ca3af' }}> · {b.note}</span>}</span>
                <button type="button" disabled={busy} onClick={() => unblock(b.id)} aria-label={`Unblock ${blockLabel(b)}`} style={{ background: 'none', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>Unblock</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
