'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import InfoButton from '@/components/InfoButton';
import { apiFetch } from '@/lib/api';

const MAX_SIDE = 1600;

// Shrinks the photo before upload. Redrawing it also drops hidden details,
// such as the GPS position that phones save inside a picture.
async function prepare(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`${file.name} could not be read. Please use a JPG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error(`${file.name} could not be prepared for upload.`);
  return blob;
}

export default function HostPhotosModal({ property, onClose, onChange }) {
  const [photos, setPhotos] = useState([]);
  const [max, setMax] = useState(8);
  const [status, setStatus] = useState('Loading photos...');
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const url = `/api/properties/${property.id}/photos`;
  const busy = status !== '';
  const room = max - photos.length;

  const load = useCallback(async () => {
    const data = await apiFetch(url);
    setPhotos(data.photos);
    setMax(data.max);
  }, [url]);

  useEffect(() => {
    load().catch((err) => setError(err.message)).finally(() => setStatus(''));
  }, [load]);

  const run = async (message, action) => {
    setError('');
    setStatus(message);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    // Refresh even after an error, since some photos may already be saved.
    await load().catch(() => {});
    await onChange().catch(() => {});
    setStatus('');
  };

  const upload = (event) => {
    const files = [...event.target.files];
    event.target.value = '';
    if (files.length === 0) return;
    if (files.length > room) {
      setError(`You can add ${room} more ${room === 1 ? 'photo' : 'photos'}. Please choose fewer.`);
      return;
    }
    run('Uploading...', async () => {
      for (const [index, file] of files.entries()) {
        setStatus(`Uploading ${index + 1} of ${files.length}...`);
        const body = await prepare(file);
        await apiFetch(url, { method: 'POST', body, headers: { 'Content-Type': body.type } });
      }
    });
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="glass-card" role="dialog" aria-modal="true" aria-label={`Photos of ${property.title}`} style={{ maxWidth: 640, width: '100%', padding: 28, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
          <div>
            <h2 style={{ color: '#fff', fontWeight: 800, fontSize: 20 }}>🖼️ Photos<InfoButton topic="hostPhotos" /></h2>
            <p style={{ color: '#D4AF37', fontSize: 13 }}>{property.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="info-popup-x">✕</button>
        </div>

        {photos.length === 0 && !busy && (
          <p style={{ color: '#9ca3af', fontSize: 14, marginBottom: 16 }}>No photos uploaded yet. Guests see a single stock or linked image until you add some.</p>
        )}
        <div className="photo-grid">
          {photos.map((photo, index) => (
            <figure key={photo.id}>
              <img src={photo.url} alt={`Photo ${index + 1} of ${property.title}`} />
              <figcaption>
                {index === 0
                  ? <span className="badge badge-gold" style={{ fontSize: 10 }}>Cover</span>
                  : <button type="button" disabled={busy} onClick={() => run('Saving...', () => apiFetch(`${url}/${photo.id}`, { method: 'PATCH' }))} aria-label={`Make photo ${index + 1} the cover`}>Make cover</button>}
                <button type="button" disabled={busy} className="danger" onClick={() => run('Deleting...', () => apiFetch(`${url}/${photo.id}`, { method: 'DELETE' }))} aria-label={`Delete photo ${index + 1}`}>Delete</button>
              </figcaption>
            </figure>
          ))}
        </div>

        {error && <p role="alert" className="form-error">{error}</p>}
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} data-testid="photo-input" />
        <button type="button" className="btn-gold" disabled={busy || room <= 0} onClick={() => inputRef.current.click()} style={{ width: '100%', justifyContent: 'center', marginTop: 18 }}>
          {status || (room > 0 ? '+ Add Photos' : 'Photo limit reached')}
        </button>
        <p style={{ color: '#9ca3af', fontSize: 12, marginTop: 8, textAlign: 'center' }}>{photos.length} of {max} photos</p>
      </div>
    </div>
  );
}
