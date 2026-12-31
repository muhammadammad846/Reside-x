'use client';
import InfoButton from '@/components/InfoButton';

const monthName = (month, options) => new Date(`${month}-01`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function MonthChart({ months }) {
  const totals = months.map((m) => m.confirmed + m.pending);
  const max = Math.max(...totals, 1);
  return (
    <ul className="month-chart">
      {months.map((m, i) => {
        const full = monthName(m.month, { month: 'long', year: 'numeric' });
        const detail = `${full}: ${plural(totals[i], 'booking')}, ${m.confirmed} confirmed and ${m.pending} pending`;
        return (
          <li key={m.month} tabIndex={0} aria-label={detail}>
            <div className="month-plot">
              <span className="month-value">{totals[i] || ''}</span>
              <span className="month-bar" style={{ height: `${(totals[i] / max) * 82}%` }} />
            </div>
            <span className="month-label">
              {monthName(m.month, { month: 'short' })}
              <small>{i === 0 || m.month.endsWith('-01') ? m.month.slice(0, 4) : '\u00a0'}</small>
            </span>
            <span className={`chart-tip ${i > months.length / 2 ? 'left' : ''}`} aria-hidden="true">
              <strong>{full}</strong>
              {m.confirmed} confirmed<br />{m.pending} pending
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function BarList({ rows, format }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <ul className="bar-list">
      {rows.map((row) => (
        <li key={row.label} title={`${row.label}: ${format(row.value)}${total ? `, ${Math.round((row.value / total) * 100)}% of the total` : ''}`}>
          <span className="bar-label">{row.label}</span>
          <span className="bar-track"><span style={{ width: `${(row.value / max) * 100}%` }} /></span>
          <span className="bar-value">{format(row.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminCharts({ charts }) {
  const { months, cities, statuses } = charts;
  const inWindow = months.some((m) => m.confirmed + m.pending > 0);
  return (
    <div style={{ marginBottom: 32 }}>
      <section className="glass-card chart-card">
        <h3>Bookings by Check-in Month<InfoButton topic="chartMonths" /></h3>
        {inWindow ? <MonthChart months={months} /> : <p>No bookings in these months yet.</p>}
      </section>
      <div className="responsive-grid-2 chart-pair">
        <section className="glass-card chart-card">
          <h3>Confirmed Revenue by City<InfoButton topic="chartCities" /></h3>
          {cities.length > 0
            ? <BarList rows={cities} format={(value) => `$${Math.round(value).toLocaleString()}`} />
            : <p>No confirmed bookings yet.</p>}
        </section>
        <section className="glass-card chart-card">
          <h3>Bookings by Status<InfoButton topic="chartStatuses" /></h3>
          <BarList rows={statuses} format={(value) => value.toLocaleString()} />
        </section>
      </div>
    </div>
  );
}
