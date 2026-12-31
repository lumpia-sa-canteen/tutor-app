import { useState } from 'react';
import './StudyPlan.css';

// The study plan bar above the lesson: progress, the list of topics and "Next topic".
export default function StudyPlan({ guide, busy, onOpenTopic, onEnd }) {
  const [open, setOpen] = useState(guide.current < 0);   // a new plan starts with the list showing
  const { topics, current, done } = guide;
  const next = current + 1;

  const openTopic = (i) => {
    setOpen(false);
    onOpenTopic(i);
  };

  return (
    <div className="plan">
      <div className="plan__bar">
        <p className="plan__status">
          <strong>Study plan</strong>
          {current < 0
            ? ` · ${topics.length} topics`
            : ` · Topic ${current + 1} of ${topics.length}: ${topics[current]?.title}`}
        </p>
        <button type="button" className="tutor__copy" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Hide' : 'Topics'}
        </button>
        {next < topics.length && (
          <button type="button" className="tutor__copy plan__next" disabled={busy} onClick={() => openTopic(next)}>
            {current < 0 ? 'Start' : 'Next topic'}
          </button>
        )}
      </div>

      {open && (
        <ol className="plan__list">
          {topics.map((t, i) => (
            <li key={i}>
              <button
                type="button"
                className={`plan__topic ${i === current ? 'plan__topic--on' : ''}`}
                disabled={busy}
                onClick={() => openTopic(i)}
              >
                <span>{done.includes(i) ? '✓' : i + 1}</span>
                <span>
                  <strong>{t.title}</strong>
                  {t.goal && <small>{t.goal}</small>}
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="tutor__copy" disabled={busy} onClick={onEnd}>
              End this plan
            </button>
          </li>
        </ol>
      )}
    </div>
  );
}