import { useEffect, useState } from 'react';
import { tutors } from '../../data/tutors';
import useParallax from '../../hooks/useParallax';
import { playVoice } from '../../hooks/playVoice';
import '../MainMenu/MainMenu.css';
import './TutorSelect.css';

// art and text for this screen only, matched to the ids in data/tutors.js
const ART = {
  eterna: {
    left: '/resources/tutor_code.jpg',
    right: '/resources/theresa2.jpg',
    info: 'A gentle guide through code. She teaches programming, algorithms, databases, networking and more.',
  },
  math: {
    left: '/resources/tutor_math.jpg',
    right: '/resources/priestess1.jpg',
    info: 'A calm mind for numbers. She walks you through algebra, geometry, calculus and statistics step by step.',
  },
};

// back button transition: square tiles that flip in diagonal order
const COLS = 12;
const ROWS = 7;
const STEP_MS = 35; // delay between one diagonal and the next

// First click on a character: the other one turns gray and the right picture slides in.
// Second click on the same character: the confirm box opens.
// Yes -> onConfirm(tutor). No / Esc -> back one step.
export default function TutorSelect({ voiceVolume = 0.8, onConfirm, onClose }) {
  // current = selected tutor id, previous = the one the new picture slides over
  const [{ current, previous }, setPick] = useState({ current: null, previous: null });
  const [asking, setAsking] = useState(false);
  const rootRef = useParallax(); // sets --mx and --my from the cursor or phone tilt
  // null = normal, 'cover' = tiles flip in, 'reveal' = tiles flip away to show the menu
  const [leaving, setLeaving] = useState(null);
  const leave = () => setLeaving((l) => l ?? 'cover');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (asking) setAsking(false);
      else setLeaving((l) => l ?? 'cover');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asking]);

  const select = (id) => {
    if (id === current) {
      setAsking(true);
      return;
    }
    setPick({ current: id, previous: current });
    playVoice('/resources/voice/tutor_select.mp3', { volume: voiceVolume });
  };

  const chosen = tutors.find((t) => t.id === current) ?? null;

  const panel = (id, extra) => {
    const t = tutors.find((x) => x.id === id);
    return (
      <div key={id} className={`tsel__panel tsel__panel--${id} ${extra}`}>
        <img className="tsel__portrait" src={ART[id].right} alt="" draggable="false" />
        <div className="tsel__wash" />
        <div className="tsel__info">
          <h3>{t.name}</h3>
          <p className="tsel__subject">{t.subject}</p>
          <p>{ART[id].info}</p>
        </div>
      </div>
    );
  };

  // runs when the last tile (bottom right) has finished flipping
  const onTilesDone = () => {
    if (leaving === 'cover') setLeaving('reveal');
    else onClose();
  };

  return (
    <div
      ref={rootRef}
      className={`tsel ${leaving === 'reveal' ? 'tsel--reveal' : ''}`}
      role="dialog"
      aria-label="Choose your tutor"
    >
      {/* right side: blurred until a tutor is picked */}
      <img className="tsel__idle" src={ART.eterna.right} alt="" />
      {previous && panel(previous, '')}
      {current && panel(current, 'tsel__panel--enter')}

      {/* left side: the two characters blended into one picture */}
      <div className="tsel__left">
        <div className="tsel__canvas">
          {tutors.map((t) => (
            <img
              key={t.id}
              className={`tsel__char tsel__char--${t.id} ${current && current !== t.id ? 'is-gray' : ''}`}
              src={ART[t.id].left}
              alt=""
              draggable="false"
            />
          ))}
          {/* invisible click areas, split along a slanted line */}
          {tutors.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tsel__hit tsel__hit--${t.id}`}
              onClick={() => select(t.id)}
              aria-label={`${t.name}, ${t.subject}`}
              aria-pressed={current === t.id}
            />
          ))}
        </div>
      </div>

      <h2 className="tsel__title">
        Choose your <span>tutor</span>
      </h2>

      {/* same back button as the main menu */}
      <button type="button" className="menu__back" onClick={leave} aria-label="Back">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="9 5 16 12 9 19" />
        </svg>
      </button>

      {asking && chosen && (
        <div className="tsel__modal" onClick={(e) => e.target === e.currentTarget && setAsking(false)}>
          <div className="tutor-pick__confirm">
            <p className="tutor-pick__name">
              {chosen.name} · {chosen.subject}
            </p>
            <p className="tutor-pick__ask">Are you sure you want to choose this tutor?</p>
            <div className="tutor-pick__buttons">
              <button
                type="button"
                className="tutor-pick__btn tutor-pick__btn--yes"
                onClick={() => onConfirm(chosen)}
              >
                Yes
              </button>
              <button type="button" className="tutor-pick__btn" onClick={() => setAsking(false)}>
                No
              </button>
            </div>
          </div>
        </div>
      )}

      {leaving && (
        <div className={`tsel__tiles tsel__tiles--${leaving}`} aria-hidden="true">
          {Array.from({ length: COLS * ROWS }, (_, i) => (
            <span
              key={i}
              style={{ animationDelay: `${((i % COLS) + Math.floor(i / COLS)) * STEP_MS}ms` }}
              onAnimationEnd={i === COLS * ROWS - 1 ? onTilesDone : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}