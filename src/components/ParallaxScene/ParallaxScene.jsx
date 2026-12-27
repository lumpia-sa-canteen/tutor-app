import { useEffect, useRef } from 'react';
import useParallax from '../../hooks/useParallax';
import './ParallaxScene.css';

export default function ParallaxScene({
  title = <>Oracle’s <span>Diary</span></>,
  background = null,        // the slideshow, drawn inside the parallax layer
  barHidden = false,        // true slides the white bars off to the left
  onBarHidden,              // called once all buttons have slid out
  extraBar = null,          // optional second bar, shown in the first slot
  extraBarHidden = true,    // true keeps the second bar off screen
  children,
}) {
  const ref = useParallax();

  // always call the newest version of onBarHidden
  const hiddenRef = useRef(onBarHidden);
  useEffect(() => {
    hiddenRef.current = onBarHidden;
  });

  // swap only after every button has really finished sliding out (a timer can fire too early)
  useEffect(() => {
    if (!barHidden) return undefined;
    let cancelled = false;
    const slides = ref.current
      .getAnimations({ subtree: true })
      .filter((a) => a.animationName === 'slot-out');
    Promise.allSettled(slides.map((a) => a.finished)).then(() => {
      if (!cancelled) hiddenRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, [barHidden, ref]);

  return (
    <main ref={ref} className="scene">
      <div className="scene__stage">
        <div className="scene__bg">{background}</div>
      </div>

      <h1 className="scene__title">{title}</h1>

      <div className="scene__panel">
        {extraBar && (
          <div
            className={`scene__bar scene__bar--extra ${extraBarHidden ? 'scene__bar--out' : ''}`}
          >
            {extraBar}
          </div>
        )}

        <div
          className={`scene__bar ${barHidden ? 'scene__bar--out' : ''}`}
        >
          {children}
        </div>
      </div>
    </main>
  );
}