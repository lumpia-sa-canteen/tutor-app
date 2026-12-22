import { useEffect, useState } from 'react';
import useParallax from '../../hooks/useParallax';
import { getSavedTutorId, getTutor } from '../../data/tutors';
import { loadFragments, restoreFragment, statusOf } from '../../data/memoryApi';
import MemoryQuiz from '../MemoryRecovery/MemoryQuiz';
import '../SessionScreen/SessionScreen.css'; // the same menu as New Session
import '../MemoryRecovery/MemoryRecovery.css';
import './DeepDiveScreen.css';

const LABELS = { lost: 'Locked memory', fading: 'Fading, review it', solid: 'Restored' };

// codename is the session it was started from
export default function DeepDiveScreen({ codename, onHome }) {
  const ref = useParallax();
  const [menuOpen, setMenuOpen] = useState(false);
  const [fragments, setFragments] = useState(null);
  const [activeKey, setActiveKey] = useState(null);
  const [message, setMessage] = useState('');
  const tutor = getTutor(getSavedTutorId(codename));
  const active = fragments?.find((f) => f.key === activeKey);
  const backdrop = tutor.id === 'math' ? '/resources/priestess1.jpg' : '/resources/theresa1.jpg';

  useEffect(() => {
    loadFragments(codename)
      .then(setFragments)
      .catch(() => setMessage('Could not load your memories. Please try again later.'));
  }, [codename]);

  // clicking anywhere outside the menu closes it
  const closeMenu = (e) => {
    if (menuOpen && !e.target.closest('.session__menu')) setMenuOpen(false);
  };

  const pass = async () => {
    const { memory, saved } = await restoreFragment(codename, active);
    setFragments((list) => list.map((f) => (f.key === active.key ? { ...f, memory } : f)));
    setMessage(saved ? '' : 'Your progress could not be saved.');
  };

  const restored = fragments?.filter((f) => statusOf(f.memory) === 'solid').length;

  return (
    <main className="dive" ref={ref} onPointerDown={closeMenu}>
      <div className="dive__backdrop" style={{ backgroundImage: `url(${backdrop})` }} />

      <div className="memory">
        <p role="status">{message}</p>
        {active ? (
          <MemoryQuiz
            key={active.key}
            lesson={active.lesson}
            tutor={tutor}
            codename={codename}
            onPass={pass}
            onBack={() => setActiveKey(null)}
          />
        ) : (
          <>
            <h1>Memory Recovery: {codename}</h1>
            {!fragments && !message && <p>Loading your memories...</p>}
            {fragments?.length === 0 && (
              <p>No memories yet. Take a lesson in Tutoring Mode first, then come back.</p>
            )}
            {fragments?.length > 0 && <p>{restored} of {fragments.length} restored</p>}
            <div className="memory__map">
              {fragments?.map((f) => {
                const status = statusOf(f.memory);
                return (
                  <button
                    type="button"
                    key={f.key}
                    className={`memory__card memory__card--${status}`}
                    onClick={() => setActiveKey(f.key)}
                  >
                    {f.lesson.title}
                    <small>{LABELS[status]}</small>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {tutor.chibi && <video className="memory__chibi" src={tutor.chibi} autoPlay loop muted playsInline />}

      <div className={`session__blur ${menuOpen ? 'session__blur--on' : ''}`} />

      <div className={`session__menu ${menuOpen ? 'session__menu--open' : ''}`}>
        <button
          className="session__burger"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Menu"
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>

        <div className="session__stack">
          <button className="session__bar" style={{ '--i': 0 }} onClick={onHome}>
            <span className="session__circle">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 11.5 12 5l8 6.5" />
                <path d="M6.5 10v9h11v-9" />
              </svg>
            </span>
            <span className="session__bar-label">Home</span>
          </button>
        </div>
      </div>
    </main>
  );
}