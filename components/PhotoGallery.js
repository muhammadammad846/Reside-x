'use client';
import { useState } from 'react';

export default function PhotoGallery({ photos, title }) {
  const [current, setCurrent] = useState(0);
  const many = photos.length > 1;
  const move = (by) => setCurrent((current + by + photos.length) % photos.length);

  return (
    <section
      aria-label={`Photos of ${title}`}
      onKeyDown={(event) => {
        if (many && event.key === 'ArrowLeft') move(-1);
        if (many && event.key === 'ArrowRight') move(1);
      }}
    >
      <div className="gallery-main">
        <img src={photos[current]} alt={many ? `${title}, photo ${current + 1} of ${photos.length}` : title} className="property-photo" />
        {many && (
          <>
            <button type="button" className="gallery-arrow" style={{ left: 14 }} onClick={() => move(-1)} aria-label="Previous photo">‹</button>
            <button type="button" className="gallery-arrow" style={{ right: 14 }} onClick={() => move(1)} aria-label="Next photo">›</button>
            <span className="gallery-count" aria-live="polite">{current + 1} / {photos.length}</span>
          </>
        )}
      </div>
      {many && (
        <div className="gallery-thumbs">
          {photos.map((photo, index) => (
            <button type="button" key={photo} onClick={() => setCurrent(index)} aria-label={`Show photo ${index + 1}`} aria-current={index === current}>
              <img src={photo} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
