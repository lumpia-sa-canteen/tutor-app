import { useEffect, useRef, useState } from 'react';
import { getSavedTutorId, getTutor } from '../../data/tutors';
import { loadFragments, restoreFragment, statusOf } from '../../data/memoryApi';
import MemoryQuiz from '../MemoryRecovery/MemoryQuiz';
import './DeepDiveScreen.css';
import '../MemoryRecovery/MemoryRecovery.css';

const LABELS = { lost: 'Locked memory', fading: 'Fading, review it', solid: 'Restored' };

// codename is the session it was started from
export default function DeepDiveScreen({ codename, onHome }) {
  const [open, setOpen] = useState(false);
  const [fragments, setFragments] = useState(null);
  const [activeKey, setActiveKey] = useState(null);
  const [message, setMessage] = useState('');
  const navRef = useRef(null);
  const tutor = getTutor(getSavedTutorId(codename));
  const active = fragments?.find((f) => f.key === activeKey);

  // clicking anywhere outside the dropdown closes it
  useEffect(() => {
    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    loadFragments(codename)
      .then(setFragments)
      .catch(() => setMessage('Could not load your memories. Please try again later.'));
  }, [codename]);

  const pass = async () => {
    const { memory, saved } = await restoreFragment(codename, active);
    setFragments((list) => list.map((f) => (f.key === active.key ? { ...f, memory } : f)));
    setMessage(saved ? '' : 'Your progress could not be saved.');
  };

  const restored = fragments?.filter((f) => statusOf(f.memory) === 'solid').length;

  return (
    <main className="dive">
      <div className="dive__nav" ref={navRef}>
        <button
          className="dive__toggle"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          Menu
          <span className={`dive__caret ${open ? 'dive__caret--open' : ''}`} aria-hidden="true">▾</span>
        </button>

        {open && (
          <ul className="dive__list" role="menu">
            <li role="none">
              <button className="dive__item" role="menuitem" onClick={onHome}>
                Main Menu
              </button>
            </li>
          </ul>
        )}
      </div>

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
    </main>
  );
}