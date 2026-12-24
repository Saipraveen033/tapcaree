import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import QRCode from 'qrcode';
import { TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { CardFinish } from '../lib/types';

export interface SmartCard3DProps {
  patientName: string;
  tapCareId: string;
  bloodGroup: string;
  emergencyContact: string;
  primaryColor: string;
  accentColor: string;
  finish: CardFinish;
  tierLabel?: string;
  photoDataUrl?: string | null;
  viewSide?: 'front' | 'back';
  zoom?: number;
  autoFloat?: boolean;
  autoRotate?: boolean;
  heightClass?: string;
  transparentBg?: boolean;
}

const CARD_W = 3.37; // ISO/IEC 7810 ID-1 ratio (85.6mm x 53.98mm)
const CARD_H = 2.125;
const CARD_D = 0.055;
const CORNER_R = 0.14;

const _tmpVec = new THREE.Vector3();

function createRoundedCardShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createNormalizedRoundedPlaneGeo(w: number, h: number, r: number): THREE.ShapeGeometry {
  const shape = createRoundedCardShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 20);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w / 2) / w;
    uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function darkenHex(hex: string, amount = 0.35): string {
  const c = new THREE.Color(hex || '#1746C8');
  c.multiplyScalar(1 - amount);
  return `#${c.getHexString()}`;
}

function drawCardFront(
  canvas: HTMLCanvasElement,
  props: {
    patientName: string;
    tapCareId: string;
    bloodGroup: string;
    emergencyContact: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
    tierLabel: string;
  },
  qrCanvas: HTMLCanvasElement | null,
  photoImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, darkenHex(props.primaryColor, 0.25));
  grad.addColorStop(0.55, props.primaryColor);
  grad.addColorStop(1, props.accentColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Brushed texture or subtle matte micro-grain
  if (props.finish === 'brushed-metal') {
    ctx.save();
    for (let y = 0; y < H; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(8,22,46,0.04)';
      ctx.fillRect(0, y, W, 1.5);
    }
    ctx.restore();
  }

  // Geometric accent arc
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.12, H * 0.65, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.12, H * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Soft gloss sweep
  const sheen = ctx.createLinearGradient(0, 0, W * 0.7, H * 0.8);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Medical pulse ECG graphic
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const py = H * 0.56;
  ctx.moveTo(0, py);
  ctx.lineTo(W * 0.25, py);
  ctx.lineTo(W * 0.29, py - 24);
  ctx.lineTo(W * 0.33, py + 44);
  ctx.lineTo(W * 0.37, py - 74);
  ctx.lineTo(W * 0.41, py + 32);
  ctx.lineTo(W * 0.44, py);
  ctx.lineTo(W * 0.72, py);
  ctx.stroke();
  ctx.restore();

  // TapCare brand lockup (transparent light logo directly on card face)
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawH = 92;
    const drawW = drawH * ratio;
    ctx.drawImage(logoImg, 58, 42, drawW, drawH);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TapCare', 62, 102);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`SMART MEDICAL CARD  ·  ${props.tierLabel.toUpperCase()}`, 62, 162);

  // NFC wave symbol (top right)
  ctx.save();
  ctx.translate(W - 96, 86);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 14 + i * 13, -0.68, 0.68);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Optional circular profile photo
  if (photoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W - 118, 224, 52, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(photoImg, W - 170, 172, 104, 104);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W - 118, 224, 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Patient name
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('PATIENT NAME', 62, 392);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
  const safeName = (props.patientName || 'Aarav Sharma').slice(0, 22);
  ctx.fillText(safeName, 62, 442);

  // TapCare ID
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('TAPCARE ID', 62, 496);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText(props.tapCareId || 'TC-DEMO-2026', 62, 534);

  // Blood group
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('BLOOD GROUP', 420, 496);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillText(props.bloodGroup || 'O+', 420, 534);

  // Emergency contact
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('EMERGENCY CONTACT', 62, 578);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(props.emergencyContact || '+91 98765 43210', 62, 608);

  // QR code container on bottom-right
  const qrSize = 186;
  const qrX = W - qrSize - 60;
  const qrY = H - qrSize - 46;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 18);
  ctx.fill();

  if (qrCanvas) {
    ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
  }
}

function drawCardBack(
  canvas: HTMLCanvasElement,
  props: {
    tapCareId: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
  },
  logoImg: HTMLImageElement | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#08162E');
  grad.addColorStop(0.6, darkenHex(props.primaryColor, 0.25));
  grad.addColorStop(1, props.primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Top magnetic/security bar aesthetic
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, 62, W, 68);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(`SECURE NFC  ·  ID ${props.tapCareId || 'TC-DEMO-2026'}`, 62, 104);

  // Center tagline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('YOUR HEALTH. ONE CARD.', 62, 238);

  // Emergency instructions block
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(62, 286, W - 124, 198, 18);
  ctx.fill();

  ctx.fillStyle = '#6990ED';
  ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('EMERGENCY ACCESS INSTRUCTIONS', 94, 330);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('1. Tap this card on any NFC-enabled smartphone or scan the front QR.', 94, 376);
  ctx.fillText('2. Only explicitly opted-in emergency details are displayed publicly.', 94, 414);
  ctx.fillText('3. Full medical records remain private behind patient authorization.', 94, 452);

  // Bottom branding + support (transparent light logo directly on card back)
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawH = 62;
    const drawW = drawH * ratio;
    ctx.drawImage(logoImg, 62, H - 118, drawW, drawH);
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText('support@tapcareforyou.com  ·  24×7 Emergency Identity Assistance', 62 + drawW + 28, H - 76);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TapCare', 62, H - 72);
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText('support@tapcareforyou.com  ·  24×7 Emergency Identity Assistance', 220, H - 74);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('If found, please notify TapCare support to return this card to its owner.', 62, H - 36);
}

function CssSmartCard3D({
  patientName,
  tapCareId,
  bloodGroup,
  emergencyContact,
  primaryColor,
  accentColor,
  finish,
  tierLabel = 'Smart Card',
  photoDataUrl = null,
  viewSide = 'front',
  zoom = 1,
  autoFloat = true,
  autoRotate = false,
  heightClass = 'h-[420px]',
}: Omit<SmartCard3DProps, 'transparentBg'>) {
  const cardRef = useRef<HTMLDivElement>(null);
  const sheenFrontRef = useRef<HTMLDivElement>(null);
  const sheenBackRef = useRef<HTMLDivElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [draggingUi, setDraggingUi] = useState(false);

  const safeId = (tapCareId || 'TC-DEMO-2026').replace(/[^A-Z0-9\-]/gi, '').toUpperCase();
  const safeName = (patientName || 'Aarav Sharma').slice(0, 22);
  const backBase = darkenHex(primaryColor, 0.25);

  const animStateRef = useRef({
    viewSide,
    zoom,
    autoFloat,
    autoRotate,
    dragRotX: 0,
    dragRotY: 0,
    spinAngle: -0.22,
    currentRotY: viewSide === 'back' ? Math.PI : -0.18,
    currentRotX: 0.08,
    currentZoom: zoom,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  animStateRef.current.viewSide = viewSide;
  animStateRef.current.zoom = zoom;
  animStateRef.current.autoFloat = autoFloat;
  animStateRef.current.autoRotate = autoRotate;

  useEffect(() => {
    let cancelled = false;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tapcareforyou.com';
    const emergencyUrl = `${origin}/?emergency=${encodeURIComponent(safeId)}`;

    QRCode.toDataURL(
      emergencyUrl,
      {
        width: 200,
        margin: 0,
        color: { dark: '#08162E', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      },
      (err, url) => {
        if (!cancelled && !err && url) {
          setQrDataUrl(url);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [safeId]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = animStateRef.current;
      elapsed += dt;

      if (st.autoRotate && !st.dragging && !reducedMotion) {
        st.spinAngle += dt * 0.62;
      }

      const sideTargetY = st.viewSide === 'back' ? Math.PI : 0;
      const floatY = st.autoFloat && !reducedMotion ? Math.sin(elapsed * 1.45) * 9 : 0;
      const floatRotX = st.autoFloat && !st.dragging && !reducedMotion ? Math.cos(elapsed * 0.65) * 0.075 : 0;

      const targetY = st.autoRotate ? st.spinAngle + st.dragRotY : sideTargetY + st.dragRotY;
      const targetX = st.dragRotX + floatRotX;
      const targetZoom = Math.max(0.75, Math.min(1.5, st.zoom));

      st.currentRotY = THREE.MathUtils.damp(st.currentRotY, targetY, 6, dt);
      st.currentRotX = THREE.MathUtils.damp(st.currentRotX, targetX, 6, dt);
      st.currentZoom = THREE.MathUtils.damp(st.currentZoom, targetZoom, 8, dt);

      const degY = (st.currentRotY * 180) / Math.PI;
      const degX = (st.currentRotX * 180) / Math.PI;

      el.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale(${st.currentZoom.toFixed(4)}) rotateX(${degX.toFixed(2)}deg) rotateY(${degY.toFixed(2)}deg)`;

      // Subtle angle-reactive metallic specular sweep
      const sheenShift = 50 + Math.sin(st.currentRotY) * 42;
      const sheenOpacity = finish === 'matte' ? 0.1 : finish === 'brushed-metal' ? 0.28 : 0.2;
      if (sheenFrontRef.current) {
        sheenFrontRef.current.style.background = `linear-gradient(115deg, transparent ${sheenShift - 26}%, rgba(255,255,255,${sheenOpacity}) ${sheenShift}%, transparent ${sheenShift + 26}%)`;
      }
      if (sheenBackRef.current) {
        const backShift = 50 - Math.sin(st.currentRotY) * 42;
        sheenBackRef.current.style.background = `linear-gradient(115deg, transparent ${backShift - 26}%, rgba(255,255,255,${sheenOpacity * 0.85}) ${backShift}%, transparent ${backShift + 26}%)`;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
    };
  }, [finish]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    animStateRef.current.dragging = true;
    animStateRef.current.lastX = e.clientX;
    animStateRef.current.lastY = e.clientY;
    setDraggingUi(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!animStateRef.current.dragging) return;
    const dx = e.clientX - animStateRef.current.lastX;
    const dy = e.clientY - animStateRef.current.lastY;
    animStateRef.current.lastX = e.clientX;
    animStateRef.current.lastY = e.clientY;
    animStateRef.current.dragRotY += dx * 0.0085;
    animStateRef.current.dragRotX = THREE.MathUtils.clamp(
      animStateRef.current.dragRotX - dy * 0.006,
      -0.55,
      0.55,
    );
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    animStateRef.current.dragging = false;
    setDraggingUi(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const edgeColor = darkenHex(primaryColor, 0.34);

  return (
    <div
      className={`tc-card3d-scene relative w-full ${heightClass} flex items-center justify-center p-4 sm:p-6 select-none touch-none ${
        draggingUi ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      aria-label="Interactive 3D TapCare smart medical card preview"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        ref={cardRef}
        className="tc-card3d-body w-full max-w-[440px] aspect-[1.586/1]"
      >
        {/* Edge thickness layers for authentic 3D profile while rotating */}
        {[-2, 0, 2].map((z) => (
          <div
            key={z}
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl pointer-events-none"
            style={{
              backgroundColor: edgeColor,
              transform: `translateZ(${z}px)`,
            }}
          />
        ))}

        {/* Front Face */}
        <div
          className="tc-card3d-face tc-card3d-front p-5 sm:p-6 text-white flex flex-col justify-between border border-white/20"
          style={{
            background: `linear-gradient(135deg, ${darkenHex(primaryColor, 0.25)} 0%, ${primaryColor} 55%, ${accentColor} 100%)`,
          }}
        >
          {/* Subtle brushed metal texture */}
          {finish === 'brushed-metal' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 3px)',
              }}
            />
          )}

          {/* Geometric rings + ECG pulse line */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 252"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
          >
            <circle cx="368" cy="30" r="110" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
            <circle cx="368" cy="30" r="158" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1.2" />
            <path
              d="M0 142 L96 142 L112 132 L128 160 L146 112 L162 156 L176 142 L288 142"
              fill="none"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Angle-reactive specular sheen */}
          <div ref={sheenFrontRef} aria-hidden="true" className="absolute inset-0 pointer-events-none" />

          {/* Top row: Brand + NFC symbol */}
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <img
                src={TAPCARE_LOGO_LIGHT}
                alt="TapCare"
                className="h-7 sm:h-8 w-auto object-contain"
                draggable={false}
              />
              <p className="text-[9px] sm:text-[10px] tracking-[0.08em] uppercase text-white/80 mt-1.5 font-medium">
                Smart Medical Card · {tierLabel}
              </p>
            </div>
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 28 28"
              fill="none"
              className="text-white/90 shrink-0 mt-0.5"
            >
              <circle cx="7" cy="14" r="1.8" fill="currentColor" />
              <path d="M11.5 9.8a6.2 6.2 0 0 1 0 8.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M15.8 6.8a10.2 10.2 0 0 1 0 14.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M20.2 3.8a14.4 14.4 0 0 1 0 20.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>

          {/* Raised metallic NFC chip + optional profile photo */}
          <div className="relative z-10 flex items-center justify-between my-auto">
            <div
              aria-hidden="true"
              className="w-11 h-8 sm:w-12 sm:h-9 rounded-md border border-slate-300/70 flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 48%, #e2e8f0 100%)',
              }}
            >
              <div className="w-5 h-3.5 rounded-[3px] border border-slate-500/45 bg-slate-300/60" />
            </div>
            {photoDataUrl && (
              <img
                src={photoDataUrl}
                alt={safeName}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border-2 border-white/85"
                draggable={false}
              />
            )}
          </div>

          {/* Bottom row: Identity fields + real scannable QR */}
          <div className="relative z-10 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[8px] sm:text-[9px] uppercase tracking-[0.08em] text-white/70">Patient Name</p>
              <p className="font-display text-base sm:text-xl font-bold leading-tight truncate">{safeName}</p>
              <div className="flex items-center gap-4 mt-1.5">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.08em] text-white/65">TapCare ID</p>
                  <p className="font-mono text-[11px] sm:text-xs font-semibold text-white">{safeId}</p>
                </div>
                <div>
                  <p className="text-[8px] uppercase tracking-[0.08em] text-white/65">Blood</p>
                  <p className="font-mono text-[11px] sm:text-xs font-bold text-white">{bloodGroup || 'O+'}</p>
                </div>
              </div>
              <p className="font-mono text-[9px] sm:text-[10px] text-white/80 mt-1 truncate">
                {emergencyContact || '+91 98765 43210'}
              </p>
            </div>
            <div className="bg-white rounded-lg p-1.5 shrink-0">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Emergency QR code for ${safeId}`}
                  className="w-14 h-14 sm:w-[70px] sm:h-[70px] block"
                  draggable={false}
                />
              ) : (
                <div className="w-14 h-14 sm:w-[70px] sm:h-[70px] rounded bg-slate-100" />
              )}
            </div>
          </div>
        </div>

        {/* Back Face */}
        <div
          className="tc-card3d-face tc-card3d-back text-white flex flex-col justify-between border border-white/20"
          style={{
            background: `linear-gradient(135deg, #08162E 0%, ${backBase} 60%, ${primaryColor} 100%)`,
          }}
        >
          {/* Angle-reactive specular sheen */}
          <div ref={sheenBackRef} aria-hidden="true" className="absolute inset-0 pointer-events-none" />

          {/* Top security strip */}
          <div className="relative z-10 mt-4 sm:mt-5 px-5 sm:px-6 py-2 bg-white/10">
            <p className="font-mono text-[9px] sm:text-[11px] font-semibold tracking-[0.06em] text-white/90 truncate">
              SECURE NFC · ID {safeId}
            </p>
          </div>

          {/* Center headline & emergency instructions */}
          <div className="relative z-10 px-5 sm:px-6 my-auto">
            <p className="font-display text-sm sm:text-lg font-bold tracking-[0.02em]">
              YOUR HEALTH. ONE CARD.
            </p>
            <div className="mt-2 sm:mt-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 sm:px-4 sm:py-3">
              <p className="text-[8px] sm:text-[9px] font-bold tracking-[0.08em] text-[#8AB0FF] uppercase">
                Emergency Access Instructions
              </p>
              <ul className="mt-1 space-y-0.5 text-[9px] sm:text-[10px] text-white/90 leading-snug">
                <li>1. Tap on any NFC smartphone or scan the front QR.</li>
                <li>2. Only opted-in emergency details are displayed.</li>
                <li>3. Full medical records remain private and protected.</li>
              </ul>
            </div>
          </div>

          {/* Bottom brand & support */}
          <div className="relative z-10 px-5 sm:px-6 pb-4 sm:pb-5 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src={TAPCARE_LOGO_LIGHT}
                  alt="TapCare"
                  className="h-5 sm:h-6 w-auto object-contain"
                  draggable={false}
                />
                <span className="text-[9px] sm:text-[10px] text-white/80">
                  support@tapcareforyou.com · 24×7 Assistance
                </span>
              </div>
              <p className="text-[8px] sm:text-[9px] text-white/55 mt-1">
                If found, please notify TapCare support to return this card to its owner.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SmartCard3D({
  patientName,
  tapCareId,
  bloodGroup,
  emergencyContact,
  primaryColor,
  accentColor,
  finish,
  tierLabel = 'Smart Card',
  photoDataUrl = null,
  viewSide = 'front',
  zoom = 1,
  autoFloat = true,
  autoRotate = false,
  heightClass = 'h-[420px]',
  transparentBg = true,
}: SmartCard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stateRef = useRef({
    viewSide,
    zoom,
    autoFloat,
    autoRotate,
    dragRotX: 0,
    dragRotY: 0,
    spinAngle: -0.22,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  stateRef.current.viewSide = viewSide;
  stateRef.current.zoom = zoom;
  stateRef.current.autoFloat = autoFloat;
  stateRef.current.autoRotate = autoRotate;

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [logoLoadedTick, setLogoLoadedTick] = useState(0);
  const texturesRef = useRef<{ front?: THREE.CanvasTexture; back?: THREE.CanvasTexture }>({});
  const materialsRef = useRef<{ front?: THREE.MeshPhysicalMaterial; back?: THREE.MeshPhysicalMaterial; body?: THREE.MeshPhysicalMaterial }>({});
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      logoImgRef.current = img;
      setLogoLoadedTick((t) => t + 1);
    };
    img.src = TAPCARE_LOGO_LIGHT;
  }, []);

  // Redraw card CanvasTextures whenever customization props change
  useEffect(() => {
    const frontCanvas = frontCanvasRef.current;
    const backCanvas = backCanvasRef.current;
    if (!frontCanvas || !backCanvas) return;

    const qrCanvas = document.createElement('canvas');
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tapcareforyou.com';
    const safeId = (tapCareId || 'TC-DEMO-2026').replace(/[^A-Z0-9\-]/gi, '').toUpperCase();
    const emergencyUrl = `${origin}/?emergency=${encodeURIComponent(safeId)}`;

    let cancelled = false;
    const renderFaces = (loadedPhoto: HTMLImageElement | null) => {
      if (cancelled) return;
      drawCardFront(
        frontCanvas,
        { patientName, tapCareId: safeId, bloodGroup, emergencyContact, primaryColor, accentColor, finish, tierLabel },
        qrCanvas,
        loadedPhoto,
        logoImgRef.current,
      );
      drawCardBack(backCanvas, { tapCareId: safeId, primaryColor, accentColor, finish }, logoImgRef.current);

      if (texturesRef.current.front) texturesRef.current.front.needsUpdate = true;
      if (texturesRef.current.back) texturesRef.current.back.needsUpdate = true;

      const roughness = finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62;
      const metalness = finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08;
      const clearcoat = finish === 'brushed-metal' ? 0.65 : finish === 'satin' ? 0.85 : 0.25;

      if (materialsRef.current.front) {
        materialsRef.current.front.roughness = roughness;
        materialsRef.current.front.metalness = metalness;
        materialsRef.current.front.clearcoat = clearcoat;
        materialsRef.current.front.needsUpdate = true;
      }
      if (materialsRef.current.back) {
        materialsRef.current.back.roughness = roughness;
        materialsRef.current.back.metalness = metalness;
        materialsRef.current.back.clearcoat = clearcoat;
        materialsRef.current.back.needsUpdate = true;
      }
      if (materialsRef.current.body) {
        materialsRef.current.body.color.set(darkenHex(primaryColor, 0.3));
        materialsRef.current.body.metalness = finish === 'brushed-metal' ? 0.88 : 0.35;
        materialsRef.current.body.roughness = finish === 'brushed-metal' ? 0.22 : 0.4;
      }

      requestRenderRef.current?.();
    };

    QRCode.toCanvas(
      qrCanvas,
      emergencyUrl,
      { width: 200, margin: 0, color: { dark: '#08162E', light: '#FFFFFF' }, errorCorrectionLevel: 'M' },
      () => {
        if (photoDataUrl) {
          const img = new Image();
          img.onload = () => renderFaces(img);
          img.onerror = () => renderFaces(null);
          img.src = photoDataUrl;
        } else {
          renderFaces(null);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [patientName, tapCareId, bloodGroup, emergencyContact, primaryColor, accentColor, finish, tierLabel, photoDataUrl, logoLoadedTick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL from renderer string
    const glProbe = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = (probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl')) as WebGLRenderingContext | null;
        if (!gl || gl.isContextLost()) {
          return { available: false, isSoftwareGl: true };
        }
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Disabled/i.test(gpu);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return { available: true, isSoftwareGl: isSoft };
      } catch {
        return { available: false, isSoftwareGl: true };
      }
    })();

    // Switch to hardware-free 60fps CSS 3D rotating card when WebGL is missing or software-emulated
    if (!glProbe.available || glProbe.isSoftwareGl) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftwareGl = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: transparentBg,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!transparentBg) {
      renderer.setClearColor(0xf4f7fc, 1);
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0, 0.25, 6.2);

    // Three-point studio lighting + cool hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x08162e, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(4.5, 5.5, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6990ed, 1.4);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    // Build dynamic CanvasTextures
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 1024;
    frontCanvas.height = 646;
    frontCanvasRef.current = frontCanvas;

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 1024;
    backCanvas.height = 646;
    backCanvasRef.current = backCanvas;

    drawCardFront(
      frontCanvas,
      {
        patientName,
        tapCareId: tapCareId || 'TC-DEMO-2026',
        bloodGroup,
        emergencyContact,
        primaryColor,
        accentColor,
        finish,
        tierLabel,
      },
      null,
      null,
      logoImgRef.current,
    );
    drawCardBack(backCanvas, {
      tapCareId: tapCareId || 'TC-DEMO-2026',
      primaryColor,
      accentColor,
      finish,
    }, logoImgRef.current);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAniso;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAniso;

    texturesRef.current = { front: frontTex, back: backTex };

    // Composite 3D Card Group
    const cardGroup = new THREE.Group();
    scene.add(cardGroup);

    // 1. Extruded rounded core body
    const coreShape = createRoundedCardShape(CARD_W, CARD_H, CORNER_R);
    const bodyGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: CARD_D,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 5,
      curveSegments: 20,
    });
    bodyGeo.translate(0, 0, -CARD_D / 2);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(darkenHex(primaryColor, 0.3)),
      metalness: finish === 'brushed-metal' ? 0.88 : 0.35,
      roughness: finish === 'brushed-metal' ? 0.22 : 0.4,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = !isSoftwareGl;
    bodyMesh.receiveShadow = !isSoftwareGl;
    cardGroup.add(bodyMesh);

    // 2. Front graphic plate
    const plateGeo = createNormalizedRoundedPlaneGeo(CARD_W - 0.01, CARD_H - 0.01, CORNER_R);
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62,
      metalness: finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08,
      clearcoat: finish === 'satin' ? 0.85 : 0.35,
      clearcoatRoughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const frontPlate = new THREE.Mesh(plateGeo, frontMat);
    frontPlate.position.z = CARD_D / 2 + 0.016;
    cardGroup.add(frontPlate);

    // 3. Back graphic plate
    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      roughness: finish === 'brushed-metal' ? 0.24 : finish === 'satin' ? 0.34 : 0.62,
      metalness: finish === 'brushed-metal' ? 0.62 : finish === 'satin' ? 0.22 : 0.08,
      clearcoat: finish === 'satin' ? 0.85 : 0.35,
      clearcoatRoughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const backPlate = new THREE.Mesh(plateGeo, backMat);
    backPlate.rotation.y = Math.PI;
    backPlate.position.z = -(CARD_D / 2 + 0.016);
    cardGroup.add(backPlate);

    // 4. Metallic Smart NFC Chip module (physical raised accent)
    const chipGeo = new THREE.BoxGeometry(0.46, 0.34, 0.018);
    const chipMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.2,
      clearcoat: 0.8,
    });
    const chipMesh = new THREE.Mesh(chipGeo, chipMat);
    chipMesh.position.set(-1.12, 0.2, CARD_D / 2 + 0.022);
    cardGroup.add(chipMesh);

    const chipEtchGeo = new THREE.BoxGeometry(0.18, 0.14, 0.02);
    const chipEtchMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.35,
    });
    const chipEtch = new THREE.Mesh(chipEtchGeo, chipEtchMat);
    chipEtch.position.set(-1.12, 0.2, CARD_D / 2 + 0.023);
    cardGroup.add(chipEtch);

    materialsRef.current = { front: frontMat, back: backMat, body: bodyMat };

    // Handle pointer drag rotation
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.dragRotY += dx * 0.008;
      stateRef.current.dragRotX = THREE.MathUtils.clamp(stateRef.current.dragRotX + dy * 0.006, -0.55, 0.55);
      if (isSoftwareGl) requestRender();
    };
    const onPointerUp = (e: PointerEvent) => {
      stateRef.current.dragging = false;
      dom.style.cursor = 'grab';
      dom.releasePointerCapture?.(e.pointerId);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    // WebGL context loss fallback
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onRestored = () => {
      setWebglUnavailable(false);
      requestRender();
    };
    dom.addEventListener('webglcontextlost', onLost);
    dom.addEventListener('webglcontextrestored', onRestored);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function stepFrame(dt: number) {
      const st = stateRef.current;
      elapsed += dt;
      if (st.autoRotate && !st.dragging) {
        st.spinAngle += dt * 0.62;
      }
      const sideTargetY = st.viewSide === 'back' ? Math.PI : 0;
      const floatY = st.autoFloat ? Math.sin(elapsed * 1.45) * 0.08 : 0;
      const floatRotX = st.autoFloat && !st.dragging ? Math.cos(elapsed * 0.65) * 0.055 : 0;

      const targetY = st.autoRotate ? st.spinAngle + st.dragRotY : sideTargetY + st.dragRotY;
      const targetX = st.dragRotX + floatRotX;
      cardGroup.rotation.y = THREE.MathUtils.damp(cardGroup.rotation.y, targetY, 6, dt);
      cardGroup.rotation.x = THREE.MathUtils.damp(cardGroup.rotation.x, targetX, 6, dt);
      cardGroup.position.y = floatY;

      const targetZ = 6.2 / Math.max(0.75, Math.min(1.5, st.zoom));
      _tmpVec.set(0, 0.25, targetZ);
      camera.position.lerp(_tmpVec, isSoftwareGl ? 1 : 1 - Math.exp(-8 * dt));
      camera.lookAt(0, 0, 0);
    }

    let renderBusy = false;
    let renderDirty = false;
    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
        lastTime = now;
        stepFrame(isSoftwareGl ? 0.12 : dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    // Initial render
    cardGroup.rotation.y = stateRef.current.viewSide === 'back' ? Math.PI : -0.18;
    cardGroup.rotation.x = 0.08;
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        stepFrame(dt);
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    } else {
      requestRender();
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, entry.contentRect.width);
      const h = Math.max(200, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl) requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onLost);
      dom.removeEventListener('webglcontextrestored', onRestored);
      bodyGeo.dispose();
      bodyMat.dispose();
      plateGeo.dispose();
      frontMat.dispose();
      backMat.dispose();
      chipGeo.dispose();
      chipMat.dispose();
      chipEtchGeo.dispose();
      chipEtchMat.dispose();
      frontTex.dispose();
      backTex.dispose();
      renderer.dispose();
    };
  }, [transparentBg]);

  if (webglUnavailable) {
    return (
      <CssSmartCard3D
        patientName={patientName}
        tapCareId={tapCareId}
        bloodGroup={bloodGroup}
        emergencyContact={emergencyContact}
        primaryColor={primaryColor}
        accentColor={accentColor}
        finish={finish}
        tierLabel={tierLabel}
        photoDataUrl={photoDataUrl}
        viewSide={viewSide}
        zoom={zoom}
        autoFloat={autoFloat}
        autoRotate={autoRotate}
        heightClass={heightClass}
      />
    );
  }

  return (
    <div className={`relative w-full ${heightClass} select-none`} aria-label="Interactive 3D TapCare smart medical card preview">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
