import { useState } from 'react';
import './MenuSlideshow.css';

// shows the picture `src`. When it changes, the new one slides in from the right,
// or from the left when `back` is true.
export default function MenuSlideshow({ images, src, back = false, positions = {} }) {
  const [shown, setShown] = useState({ src, previous: null, back: false });

  // remember what was on screen, so it can slide away
  if (src !== shown.src) {
    setShown({ src, previous: shown.src, back });
  }

  const stateOf = (image) => {
    if (image === shown.src) return shown.previous ? 'is-entering' : 'is-still';
    return image === shown.previous ? 'is-leaving' : '';
  };

  return (
    <div className={`slides ${shown.back ? 'slides--back' : ''}`} aria-hidden="true">
      {images.map((image) => (
        <div key={image} className={`slides__item ${stateOf(image)}`}>
          <img src={image} alt="" style={{ objectPosition: positions[image] }} />
        </div>
      ))}
    </div>
  );
}