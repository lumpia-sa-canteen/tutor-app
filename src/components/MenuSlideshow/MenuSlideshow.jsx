import './MenuSlideshow.css';

// shows one picture at a time. Raising `index` brings the next one in from the right,
// lowering it plays the same move backwards.
export default function MenuSlideshow({ images, index = 0, positions = {} }) {
  return (
    <div className="slides" aria-hidden="true">
      {images.map((src, i) => (
        <div
          key={src}
          className={`slides__item ${i === index ? 'is-active' : i < index ? 'is-before' : 'is-after'}`}
        >
          <img src={src} alt="" style={{ objectPosition: positions[src] }} />
        </div>
      ))}
    </div>
  );
}