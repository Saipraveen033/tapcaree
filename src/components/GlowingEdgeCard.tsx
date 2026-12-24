import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

export interface GlowingEdgeCardProps extends HTMLAttributes<HTMLDivElement> {
  mode?: 'dark' | 'light';
  children?: ReactNode;
}

/**
 * GlowingEdgeCard
 *
 * Interactive card with colored mesh-gradient edges and ambient halo that
 * follow the pointer angle and proximity, plus a smooth intro sweep when
 * scrolled into view.
 */
export function GlowingEdgeCard({
  mode = 'light',
  className,
  children,
  style,
  onPointerMove,
  ...props
}: GlowingEdgeCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const animatingRef = useRef(false);
  const rafRef = useRef(0);
  const hasPlayedIntroRef = useRef(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const round = (value: number, precision = 3) => parseFloat(value.toFixed(precision));
  const clamp = (value: number, min = 0, max = 100) => Math.min(Math.max(value, min), max);

  const stopIntro = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (animatingRef.current) {
      animatingRef.current = false;
      setIsAnimating(false);
      cardRef.current?.classList.remove('animating');
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = clamp((100 / rect.width) * x);
    const py = clamp((100 / rect.height) * y);

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;

    let kx = Infinity;
    let ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    const edge = clamp(1 / Math.min(kx, ky), 0, 1);

    let angle = 0;
    if (dx !== 0 || dy !== 0) {
      angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
      if (angle < 0) angle += 360;
    }

    el.style.setProperty('--pointer-x', `${round(px)}%`);
    el.style.setProperty('--pointer-y', `${round(py)}%`);
    el.style.setProperty('--pointer-deg', `${round(angle)}deg`);
    el.style.setProperty('--pointer-d', `${round(edge * 100)}`);

    if (animatingRef.current) {
      stopIntro();
    }
  };

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let timer = 0;

    const playAnimation = () => {
      if (!cardRef.current || hasPlayedIntroRef.current) return;
      hasPlayedIntroRef.current = true;
      animatingRef.current = true;
      setIsAnimating(true);
      cardRef.current.classList.add('animating');

      const angleStart = 110;
      const angleEnd = 465;
      cardRef.current.style.setProperty('--pointer-deg', `${angleStart}deg`);

      const startTime = performance.now();

      const animate = (now: number) => {
        const target = cardRef.current;
        if (!target || !animatingRef.current) return;

        const elapsed = now - startTime;

        if (elapsed > 500 && elapsed < 1000) {
          const t = (elapsed - 500) / 500;
          const ease = 1 - Math.pow(1 - t, 3);
          target.style.setProperty('--pointer-d', `${ease * 100}`);
        }

        if (elapsed > 500 && elapsed < 2000) {
          const t = (elapsed - 500) / 1500;
          const ease = t * t * t;
          const deg = (angleEnd - angleStart) * (ease * 0.5) + angleStart;
          target.style.setProperty('--pointer-deg', `${deg}deg`);
        }

        if (elapsed >= 2000 && elapsed < 4250) {
          const t = (elapsed - 2000) / 2250;
          const ease = 1 - Math.pow(1 - t, 3);
          const deg = (angleEnd - angleStart) * (0.5 + ease * 0.5) + angleStart;
          target.style.setProperty('--pointer-deg', `${deg}deg`);
        }

        if (elapsed > 3000 && elapsed < 4500) {
          const t = (elapsed - 3000) / 1500;
          const ease = t * t * t;
          target.style.setProperty('--pointer-d', `${(1 - ease) * 100}`);
        }

        if (elapsed < 4500) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          stopIntro();
        }
      };

      rafRef.current = requestAnimationFrame(animate);
    };

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            timer = window.setTimeout(playAnimation, 220);
          }
        },
        { threshold: 0.2 },
      );
      observer.observe(el);

      return () => {
        observer.disconnect();
        clearTimeout(timer);
        stopIntro();
      };
    }

    timer = window.setTimeout(playAnimation, 500);
    return () => {
      clearTimeout(timer);
      stopIntro();
    };
  }, []);

  const cssVars = {
    '--glow-sens': '30',
    '--pointer-x': '50%',
    '--pointer-y': '50%',
    '--pointer-deg': '45deg',
    '--pointer-d': '0',
    '--color-sens': 'calc(var(--glow-sens) + 20)',
    '--card-bg':
      mode === 'light'
        ? 'linear-gradient(8deg, #f8faff 72%, #ffffff 72.5%)'
        : 'linear-gradient(8deg, #1a1a1a 75%, color-mix(in hsl, #1a1a1a, white 2.5%) 75.5%)',
    '--blend': mode === 'light' ? 'multiply' : 'soft-light',
    '--glow-blend': mode === 'light' ? 'normal' : 'plus-lighter',
    '--glow-color': mode === 'light' ? '225deg 92% 62%' : '40deg 80% 80%',
    '--glow-boost': mode === 'light' ? '0%' : '0%',
    '--fg': mode === 'light' ? '#08162E' : '#FFFFFF',
    '--mesh-bg-opacity': mode === 'light' ? '0.22' : '1',
    '--glow-opacity': mode === 'light' ? '0.45' : '1',
    ...style,
  } as CSSProperties;

  const classes = [
    'glowing-edge-card relative isolate flex flex-col rounded-2xl transition-colors duration-300',
    mode === 'light' ? 'light-mode' : 'dark-mode',
    isAnimating ? 'animating' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={cardRef}
      className={classes}
      onPointerMove={handlePointerMove}
      style={cssVars}
      {...props}
    >
      {/* Ambient outer + inner edge glow halo */}
      <div className="glowing-card-glow" aria-hidden="true" />

      {/* Solid card base */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 z-0 rounded-[inherit] border ${
          mode === 'light' ? 'border-slate-200/90' : 'border-white/20'
        }`}
        style={{ background: 'var(--card-bg)' }}
      />

      {/* Soft mesh gradient bleed inside the corners */}
      <div className="glowing-card-mesh-bg" aria-hidden="true" />

      {/* Crisp luminous mesh gradient border ring */}
      <div className="glowing-card-mesh-border-wrap" aria-hidden="true">
        <div className="glowing-card-mesh-border" />
      </div>

      {/* Interactive card content */}
      <div className="relative z-10 w-full h-full rounded-[inherit]">{children}</div>
    </div>
  );
}

export default GlowingEdgeCard;
