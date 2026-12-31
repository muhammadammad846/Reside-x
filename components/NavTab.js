'use client';
import InfoButton from '@/components/InfoButton';

export default function NavTab({ icon, label, active, onSelect, topic }) {
  return (
    <div className="nav-tab">
      <button
        type="button"
        className={`sidebar-link ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={onSelect}
      >
        <span style={{ fontSize: 18 }} aria-hidden="true">{icon}</span>
        <span>{label}</span>
      </button>
      <InfoButton topic={topic} />
    </div>
  );
}
