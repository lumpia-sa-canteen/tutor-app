import { useState } from 'react';
import useParallax from '../../hooks/useParallax';
import '../LoadPrompt/LoadPrompt.css';      // same look as the Load Session box

// Box in the middle of the screen for a question outside the tutor's subject.
// onClose() is called after the box has faded out.
export default function OffTopicPrompt({ message, onClose }) {
  const ref = useParallax();
  const [leaving, setLeaving] = useState(false);

  const close = () => setLeaving(true);

  const handleAnimationEnd = (e) => {
    if (e.target !== e.currentTarget || e.animationName !== 'loadp-out') return;
    onClose();
  };

  return (
    <div
      ref={ref}
      className={`loadp ${leaving ? 'loadp--out' : ''}`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="offtopic-title"
      aria-describedby="offtopic-text"
      onAnimationEnd={handleAnimationEnd}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="loadp__glow loadp__glow--a" aria-hidden="true" />
      <div className="loadp__glow loadp__glow--b" aria-hidden="true" />

      <div className="loadp__panel">
        <h2 id="offtopic-title" className="loadp__title">
          Off Topic
        </h2>
        <p id="offtopic-text" className="loadp__sub">{message}</p>
        <div className="loadp__actions">
          <button type="button" className="loadp__btn" onClick={close} autoFocus>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}