// React Bits Carousel, adapted for looping scale cards with progress bars.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, PauseIcon, PlayIcon } from '@hugeicons/core-free-icons';
import './Carousel.css';

const wrap = (value, count) => ((value % count) + count) % count;
const nearest = (offset, count) => wrap(offset + count / 2, count) - count / 2;
const STIFFNESS = 150;
const DAMPING = 24;

export default function Carousel({
  items, label, baseWidth = 640, peek = 0, radius = 12,
  autoplay = false, autoplayDelay = 3000, pauseOnHover = false,
}) {
  const root = useRef(null);
  const viewport = useRef(null);
  const engine = useRef(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [interacting, setInteracting] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const count = items.length;
  const auto = autoplay && !reduced && count > 1;
  const running = auto && !paused && visible && !interacting && !focused && !(pauseOnHover && hovered);

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => setReduced(media.matches);
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(root.current);
    media.addEventListener('change', motion);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', motion);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useLayoutEffect(() => {
    const stage = viewport.current;
    if (!count) return;
    const slides = Array.from(stage.children);
    let target = Number(stage.dataset.index);
    let position = target;
    let velocity = 0;
    let drag = null;
    let wheelTimer = 0;
    let frame = 0;
    let last = 0;
    let width, span;

    function apply() {
      slides.forEach((slide, index) => {
        const offset = nearest(index - position, count);
        const near = Math.min(Math.abs(offset), 1);
        const x = offset * span - Math.sign(offset) * near * width * 0.06;
        slide.style.transform = `translate3d(${x}px,0,0) scale(${1 - 0.12 * near})`;
        slide.style.opacity = String(1 - 0.5 * near);
        slide.style.visibility = Math.abs(offset) < 1.5 ? 'visible' : 'hidden';
      });
    }

    function resize() {
      width = slides[0].offsetWidth;
      span = width + 16;
      apply();
    }

    function tick(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        velocity += (STIFFNESS * (target - position) - DAMPING * velocity) * h;
        position += velocity * h;
      }
      if (Math.abs(target - position) < 0.0004 && Math.abs(velocity) < 0.004) {
        position = target;
        stop();
      } else {
        frame = requestAnimationFrame(tick);
      }
      apply();
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = last = velocity = 0;
    }

    function moveTo(next, speed = 0) {
      clearTimeout(wheelTimer);
      drag = null;
      setInteracting(false);
      target = next;
      setActive(wrap(target, count));
      velocity = speed;
      if (reduced) {
        position = target;
        apply();
      } else if (!frame) {
        frame = requestAnimationFrame(tick);
      }
    }

    function down(event) {
      if (!event.isPrimary || event.button !== 0) return;
      clearTimeout(wheelTimer);
      stop();
      stage.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, p: position, samples: [] };
      setInteracting(true);
    }

    function move(event) {
      if (drag?.id !== event.pointerId) return;
      position = drag.p - (event.clientX - drag.x) / span;
      drag.samples.push([event.timeStamp, event.clientX]);
      if (drag.samples.length > 8) drag.samples.shift();
      apply();
    }

    function release(event) {
      if (drag?.id !== event.pointerId) return;
      if (event.type !== 'pointerup') return moveTo(target);
      const distance = position - drag.p;
      if (Math.abs(event.clientX - drag.x) < 6) {
        const card = slides[wrap(target, count)].getBoundingClientRect();
        return moveTo(target + (event.clientX < card.left ? -1 : event.clientX > card.right ? 1 : 0));
      }
      const sample = drag.samples.find(([time]) => event.timeStamp - time < 90);
      const speed = sample
        ? (sample[1] - event.clientX) * 1000 / (Math.max(16, event.timeStamp - sample[0]) * span)
        : 0;
      const direction = Math.abs(speed) > 0.8 ? speed : Math.abs(distance) > 0.18 ? distance : 0;
      moveTo(target + Math.sign(direction), Math.max(-6, Math.min(6, speed)));
    }

    function wheel(event) {
      if (drag || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      stop();
      setInteracting(true);
      position += event.deltaX / span;
      apply();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => moveTo(Math.round(position)), 120);
    }

    engine.current = {
      step: direction => moveTo(target + direction),
      goTo: index => moveTo(target + nearest(index - target, count)),
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    const events = { pointerdown: down, pointermove: move, pointerup: release,
      pointercancel: release, lostpointercapture: release, wheel };
    for (const [name, fn] of Object.entries(events)) stage.addEventListener(name, fn, { passive: false });
    return () => {
      stop();
      clearTimeout(wheelTimer);
      observer.disconnect();
      for (const [name, fn] of Object.entries(events)) stage.removeEventListener(name, fn);
    };
  }, [count, reduced, peek]);

  function navigate(event) {
    const actions = {
      ArrowLeft: () => engine.current.step(-1),
      ArrowRight: () => engine.current.step(1),
      Home: () => engine.current.goTo(0),
      End: () => engine.current.goTo(count - 1),
    };
    if (!Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    actions[event.key]();
  }

  return (
    <section ref={root} className="carousel-container" aria-label={label} aria-roledescription="carousel"
      tabIndex={0} onKeyDown={navigate}
      onPointerEnter={e => setHovered(e.pointerType === 'mouse')} onPointerLeave={() => setHovered(false)}
      onFocus={e => setFocused(e.target.matches(':focus-visible'))} onBlur={() => setFocused(false)}
      style={{ maxWidth: baseWidth, '--carousel-peek': `${peek}px`, '--carousel-radius': `${radius}px` }}>
      <div ref={viewport} className="carousel-viewport" data-index={active} aria-live={running ? 'off' : 'polite'}>
        {items.map(({ title, icon, description }, index) => (
          <div key={title} className="carousel-slide" role="group" aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`} aria-hidden={index !== active}>
            <span className="carousel-icon" aria-hidden="true">{icon}</span>
            <div>
              <h2 className="carousel-title">{title}</h2>
              <p className="carousel-description">{description}</p>
            </div>
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="carousel-controls">
          <button type="button" aria-label="Previous slide" onClick={() => engine.current.step(-1)}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} />
          </button>
          <div className="carousel-bars">
            {items.map(({ title }, index) => (
              <button type="button" key={title} aria-label={`Go to slide ${index + 1}: ${title}`}
                aria-current={active === index || undefined} onClick={() => engine.current.goTo(index)}>
                <span className="carousel-bar-track">
                  {index === active && <span className="carousel-bar-fill" data-timed={auto || undefined}
                    style={{ animationDuration: auto ? `${autoplayDelay}ms` : undefined,
                      animationPlayState: running ? 'running' : 'paused' }}
                    onAnimationEnd={() => engine.current.step(1)} />}
                </span>
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next slide" onClick={() => engine.current.step(1)}>
            <HugeiconsIcon icon={ArrowRight01Icon} size={20} />
          </button>
          {auto && <button type="button" aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'}
            onClick={() => setPaused(!paused)}>
            <HugeiconsIcon icon={paused ? PlayIcon : PauseIcon} size={17} />
          </button>}
        </div>
      )}
    </section>
  );
}
