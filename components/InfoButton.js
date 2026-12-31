'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { INFO } from '@/lib/infoContent';

// A small "i" button that opens a popup explaining the feature next to it.
// The text for each topic lives in lib/infoContent.js.
export default function InfoButton({ topic, title }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();
  const textId = useId();
  const info = INFO[topic];

  useEffect(() => {
    if (!open) return undefined;
    const button = buttonRef.current;
    closeRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
      // The close buttons are the only controls, so focus stays between them.
      if (event.key === 'Tab') {
        const buttons = closeRef.current?.closest('.info-popup').querySelectorAll('button');
        if (!buttons?.length) return;
        event.preventDefault();
        const index = [...buttons].indexOf(document.activeElement);
        buttons[(index + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      button?.focus();
    };
  }, [open]);

  if (!info) return null;
  const heading = title || info.title;
  const close = () => setOpen(false);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="info-button"
        data-topic={topic}
        aria-label={`About ${heading}`}
        aria-haspopup="dialog"
        onClick={(event) => {
          // Many of these sit inside clickable cards.
          event.stopPropagation();
          event.preventDefault();
          setOpen(true);
        }}
      >
        i
      </button>
      {open &&
        createPortal(
          <div
            className="info-overlay"
            onClick={(event) => {
              event.stopPropagation();
              if (event.target === event.currentTarget) close();
            }}
          >
            <div className="info-popup" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={textId}>
              <div className="info-popup-header">
                <span className="info-popup-mark" aria-hidden="true">i</span>
                <h2 id={titleId}>{heading}</h2>
                <button ref={closeRef} type="button" className="info-popup-x" onClick={close} aria-label="Close">✕</button>
              </div>
              <div id={textId}>
                <p>{info.text}</p>
                {info.points && (
                  <ul>
                    {info.points.map((point) => <li key={point}>{point}</li>)}
                  </ul>
                )}
              </div>
              <button type="button" className="btn-gold info-popup-ok" onClick={close}>Got it</button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
