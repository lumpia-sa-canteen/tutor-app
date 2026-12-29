import './TileFlip.css';

const COLS = 8;
const ROWS = 5;
const STEP_MS = 55;  // delay between one diagonal and the next
const HOLD_MS = 700; // how long the full picture stays

// phase 'cover': panels flip in and build the picture. phase 'reveal': they flip away.
export default function TileFlip({ phase, image, onDone }) {
  return (
    <div className={`tflip tflip--${phase}`} aria-hidden="true">
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const delay = (col + row) * STEP_MS + (phase === 'reveal' ? HOLD_MS : 0);
        return (
          <span
            key={i}
            style={{
              '--col': col,
              '--row': row,
              backgroundImage: `url(${image})`,
              animationDelay: `${delay}ms`,
            }}
            onAnimationEnd={i === COLS * ROWS - 1 ? onDone : undefined}
          />
        );
      })}
      <p className="tflip__title">
        Oracle’s <b>Diary</b>
      </p>
    </div>
  );
}