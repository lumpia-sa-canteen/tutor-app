import { useEffect, useRef, useState } from 'react';
import { PARALLAX_MIN, PARALLAX_MAX, getParallax, saveParallax } from '../../data/parallax';
import '../VolumeControl/VolumeControl.css';

const SOUND_DELAY_MS = 300;   // wait this long after the last move before playing the sound
const STEP = 5;

// the Parallax bar in the Menu sub menu: one slider for how much the screens move
export default function ParallaxControl({ onSettle, onBack }) {
  const [value, setValue] = useState(getParallax);
  const heard = useRef(value);                 // the value the sound last played for
  const settle = useRef(onSettle);

  useEffect(() => {
    settle.current = onSettle;
  });

  // play the sound once the slider stops moving
  useEffect(() => {
    if (value === heard.current) return;
    const timer = setTimeout(() => {
      heard.current = value;
      settle.current();
    }, SOUND_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);

  const handleChange = (e) => {
    const next = Number(e.target.value);
    setValue(next);
    saveParallax(next);                        // the movement changes right away
  };

  const fill = ((value - PARALLAX_MIN) / (PARALLAX_MAX - PARALLAX_MIN)) * 100;

  return (
    <>
      <div className="volume">
        <span className="volume__label">Parallax</span>

        <input
          className="volume__slider"
          type="range"
          min={PARALLAX_MIN}
          max={PARALLAX_MAX}
          step={STEP}
          value={value}
          onChange={handleChange}
          aria-label="Parallax"
          style={{ '--fill': `${fill}%` }}
        />

        <output className="volume__value" style={{ minWidth: '4.5ch' }}>
          {value}%
        </output>
      </div>

      <button className="menu__back" onClick={onBack} aria-label="Back">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="9 5 16 12 9 19" />
        </svg>
      </button>
    </>
  );
}