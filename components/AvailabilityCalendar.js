'use client';
import { useState } from 'react';
import { addDays, overlapsAny } from '@/lib/dates';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthDays(month) {
  const first = `${month}-01`;
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
}

function shiftMonth(month, by) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

const format = (date, options) => new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });

// Pick a range by clicking its first day, then its last.
// mode "stay": the last day is check-out, so it may be a day another guest arrives.
// mode "days": both days are part of the range, and one day alone is allowed.
// ranges: [{ start, end, kind }], where end is the first free day again.
export default function AvailabilityCalendar({ ranges, today, start, end, onChange, mode = 'stay' }) {
  const [month, setMonth] = useState((start || today).slice(0, 7));
  const choosingEnd = Boolean(start && !end);

  const canEnd = (day) => {
    if (!choosingEnd || (mode === 'stay' ? day <= start : day < start)) return false;
    return !overlapsAny(ranges, start, mode === 'stay' ? day : addDays(day, 1));
  };
  const takenBy = (day) => ranges.find((range) => range.start <= day && range.end > day);

  const select = (day) => {
    if (canEnd(day)) onChange({ start, end: day });
    else onChange({ start: day, end: '' });
  };

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} disabled={month <= today.slice(0, 7)} aria-label="Previous month">‹</button>
        <strong aria-live="polite">{format(`${month}-01`, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">›</button>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS.map((name) => <span key={name} className="calendar-weekday">{name}</span>)}
        {monthDays(month).map((day, index) => {
          if (!day) return <span key={`empty-${index}`} />;
          const taken = takenBy(day);
          const past = day < today;
          const selected = day === start || day === end;
          const between = start && end && day > start && day < end;
          const disabled = past || (Boolean(taken) && !canEnd(day));
          const state = selected ? 'selected' : past ? 'past' : taken ? taken.kind || 'taken' : between ? 'between' : 'free';
          const spoken = { selected: 'selected', past: 'past', taken: 'not available', booked: 'booked', blocked: 'blocked', between: 'in your selection', free: 'available' };
          return (
            <button
              type="button"
              key={day}
              data-day={day}
              className={`calendar-day ${state}`}
              disabled={disabled}
              aria-pressed={selected}
              aria-label={`${format(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}, ${spoken[state]}`}
              onClick={() => select(day)}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
