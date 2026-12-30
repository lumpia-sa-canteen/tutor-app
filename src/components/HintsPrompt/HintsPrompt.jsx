import { useState } from 'react';
import useParallax from '../../hooks/useParallax';
import { loadShowHints, saveShowHints } from '../../data/hints';
import '../LoadPrompt/LoadPrompt.css';   // same look as the Load Session box

// "Show Hints?" box. Yes / No saves the choice, Esc closes without changing it.
// onClose() is called after the box has faded out.
export default function HintsPrompt({ onClose }) {
  const ref = useParallax();
  const [on] = useState(loadShowHints);
  const [leaving, setLeaving] = useState(false);

  const choose = (show) => {
    saveShowHints(show);
    setLeaving(true);
  };

  const handleAnimationEnd = (e) => {
    if (e.target !== e.currentTarget || e.animationName !== 'loadp-out') return;
    onClose();
  };

  return (
    <div
      ref={ref}
      className={`loadp ${leaving ? 'loadp--out' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hints-title"
      onAnimationEnd={handleAnimationEnd}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setLeaving(true);
      }}
    >
      <div className="loadp__glow loadp__glow--a" aria-hidden="true" />
      <div className="loadp__glow loadp__glow--b" aria-hidden="true" />

      <div className="loadp__panel">
        <h2 id="hints-title" className="loadp__title">
          Show Hints?
        </h2>
        <p className="loadp__sub">
          Get a hint after a wrong answer. Hints are currently {on ? 'on' : 'off'}.
        </p>

        <div className="loadp__actions">
          <button type="button" className="loadp__btn" onClick={() => choose(true)} autoFocus>
            Yes
          </button>
          <button type="button" className="loadp__btn loadp__btn--ghost" onClick={() => choose(false)}>
            No
          </button>
        </div>
      </div>
    </div>
  );
}