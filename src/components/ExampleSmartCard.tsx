import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { RotateCw } from 'lucide-react';
import { TAPCARE_LOGO, TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { CardFinish } from '../lib/types';

export interface ExampleSmartCardProps {
  patientName: string;
  tapCareId: string;
  bloodGroup: string;
  emergencyContact: string;
  tierLabel: string;
  primaryColor: string;
  accentColor: string;
  finish: CardFinish;
  surfaceTheme?: 'light' | 'dark';
  roleLabel?: string;
  compact?: boolean;
}

function darkenHex(hex: string, factor = 0.28): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#08162E';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - factor)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - factor)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function ExampleSmartCard({
  patientName,
  tapCareId,
  bloodGroup,
  emergencyContact,
  tierLabel,
  primaryColor,
  accentColor,
  finish,
  surfaceTheme = 'dark',
  roleLabel,
  compact = false,
}: ExampleSmartCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');

  const isLight = surfaceTheme === 'light';

  useEffect(() => {
    let active = true;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tapcareforyou.com';
    const emergencyUrl = `${origin}/?emergency=${encodeURIComponent(tapCareId)}`;
    QRCode.toDataURL(
      emergencyUrl,
      {
        width: 160,
        margin: 0,
        color: { dark: '#08162E', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      },
      (err, url) => {
        if (active && !err && url) setQrUrl(url);
      },
    );
    return () => {
      active = false;
    };
  }, [tapCareId]);

  const frontBackground = isLight
    ? 'linear-gradient(135deg, #FFFFFF 0%, #F4F7FC 58%, #E6EEFC 100%)'
    : `linear-gradient(135deg, ${darkenHex(primaryColor, 0.28)} 0%, ${primaryColor} 52%, ${accentColor} 100%)`;

  const backBackground = isLight
    ? 'linear-gradient(135deg, #08162E 0%, #10254D 58%, #1746C8 100%)'
    : `linear-gradient(135deg, #08162E 0%, ${darkenHex(primaryColor, 0.22)} 62%, ${primaryColor} 100%)`;

  const finishOverlay =
    finish === 'brushed-metal'
      ? {
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 3px)',
        }
      : finish === 'satin'
        ? {
            backgroundImage:
              'linear-gradient(115deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.04) 38%, transparent 62%)',
          }
        : undefined;

  return (
    <div className="relative w-full select-none group">
      {/* Subtle flip button outside the card face */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setFlipped((f) => !f);
        }}
        aria-label={flipped ? `Show front of ${tierLabel} example card` : `Show back of ${tierLabel} example card`}
        className="absolute -top-2 -right-2 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 text-[#08162E] border border-slate-200 shadow-sm hover:border-[#2361F3] hover:text-[#1746C8] text-[10px] font-semibold transition-colors cursor-pointer"
      >
        <RotateCw className={`w-3 h-3 transition-transform duration-300 ${flipped ? 'rotate-180' : ''}`} />
        {flipped ? 'Front' : 'Back'}
      </button>

      {/* 3D Flip Container */}
      <div className="w-full aspect-[1.586/1]" style={{ perspective: '1200px' }}>
        <div
          className="relative w-full h-full transition-transform duration-500 ease-out"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
          onClick={() => setFlipped((f) => !f)}
        >
          {/* FRONT FACE */}
          <div
            className={`absolute inset-0 rounded-2xl overflow-hidden flex flex-col justify-between cursor-pointer ${
              compact ? 'p-4' : 'p-4 sm:p-5'
            } ${
              isLight
                ? 'border border-slate-300/80 text-[#08162E] shadow-[0_14px_30px_-10px_rgba(8,22,46,0.18)]'
                : 'border border-white/15 text-white shadow-[0_16px_34px_-10px_rgba(8,22,46,0.42)]'
            }`}
            style={{
              background: frontBackground,
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {/* Finish sheen / brushed metal lines */}
            {finishOverlay && <div className="pointer-events-none absolute inset-0" style={finishOverlay} />}

            {/* Concentric signal arc accent */}
            <svg
              className="pointer-events-none absolute -right-10 -top-12 w-44 h-44 opacity-20"
              viewBox="0 0 160 160"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="96" cy="64" r="44" stroke={isLight ? '#2361F3' : '#FFFFFF'} strokeWidth="1.2" />
              <circle cx="96" cy="64" r="68" stroke={isLight ? '#2361F3' : '#FFFFFF'} strokeWidth="1.2" />
            </svg>

            {/* Medical pulse ECG graphic */}
            <svg
              className="pointer-events-none absolute inset-x-0 top-[44%] w-full h-12 opacity-20"
              viewBox="0 0 360 60"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0 32 H96 L112 20 L126 50 L140 6 L154 44 L166 32 H260"
                stroke={isLight ? '#1746C8' : '#FFFFFF'}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {/* Top row: TapCare Logo + NFC waves */}
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <img
                  src={isLight ? TAPCARE_LOGO : TAPCARE_LOGO_LIGHT}
                  alt="TapCare"
                  className={`${compact ? 'h-5' : 'h-6 sm:h-7'} w-auto object-contain object-left`}
                />
                <p
                  className={`text-[9px] font-medium tracking-[0.12em] uppercase mt-1 truncate ${
                    isLight ? 'text-[#1746C8]' : 'text-white/80'
                  }`}
                >
                  {roleLabel ? `${roleLabel} · ${tierLabel}` : `Smart Medical Card · ${tierLabel}`}
                </p>
              </div>

              {/* NFC icon */}
              <svg
                className={`${compact ? 'w-5 h-5' : 'w-6 h-6'} shrink-0 ${isLight ? 'text-[#1746C8]' : 'text-white/90'}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
                <path d="M9 8.5a5 5 0 0 1 0 7" />
                <path d="M12.5 5.5a9 9 0 0 1 0 13" />
                <path d="M16 3a13 13 0 0 1 0 18" />
              </svg>
            </div>

            {/* Metallic NFC chip */}
            <div className="relative z-10 flex items-center my-auto pt-1">
              <div
                className={`${compact ? 'w-7 h-5' : 'w-8 h-6'} rounded-[5px] border flex items-center justify-center ${
                  isLight
                    ? 'bg-gradient-to-br from-slate-200 via-slate-100 to-slate-300 border-slate-400/60'
                    : 'bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 border-white/50'
                }`}
              >
                <div className="w-3.5 h-2.5 rounded-[2px] border border-slate-500/45" />
              </div>
            </div>

            {/* Bottom row: Holder info + real scannable QR */}
            <div className="relative z-10 flex items-end justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[7.5px] font-medium uppercase tracking-[0.12em] ${
                    isLight ? 'text-slate-500' : 'text-white/65'
                  }`}
                >
                  Patient Name
                </p>
                <p className={`font-display font-bold leading-tight truncate ${compact ? 'text-[13px]' : 'text-sm sm:text-[15px]'}`}>
                  {patientName}
                </p>

                <div className="flex items-center gap-3 mt-1.5">
                  <div className="min-w-0">
                    <p
                      className={`text-[7px] uppercase tracking-[0.1em] ${
                        isLight ? 'text-slate-500' : 'text-white/60'
                      }`}
                    >
                      TapCare ID
                    </p>
                    <p className={`font-mono font-semibold tabular-nums truncate ${compact ? 'text-[9.5px]' : 'text-[10.5px]'}`}>
                      {tapCareId}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <p
                      className={`text-[7px] uppercase tracking-[0.1em] ${
                        isLight ? 'text-slate-500' : 'text-white/60'
                      }`}
                    >
                      Blood
                    </p>
                    <p className={`font-mono font-bold ${compact ? 'text-[10px]' : 'text-[11px]'}`}>{bloodGroup}</p>
                  </div>
                </div>

                {!compact && (
                  <p className={`font-mono text-[9px] mt-1 truncate ${isLight ? 'text-slate-600' : 'text-white/75'}`}>
                    ICE: {emergencyContact}
                  </p>
                )}
              </div>

              <div
                className={`bg-white rounded-lg p-1 shrink-0 shadow-sm ${
                  isLight ? 'border border-slate-200' : ''
                }`}
              >
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={`Emergency QR code for ${tapCareId}`}
                    className={`${compact ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14'} block`}
                  />
                ) : (
                  <div className={`${compact ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14'} bg-slate-100 rounded`} />
                )}
              </div>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            className={`absolute inset-0 rounded-2xl overflow-hidden flex flex-col justify-between text-white border border-white/15 shadow-[0_16px_34px_-10px_rgba(8,22,46,0.42)] cursor-pointer ${
              compact ? 'p-3.5' : 'p-4 sm:p-5'
            }`}
            style={{
              background: backBackground,
              transform: 'rotateY(180deg)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            {/* Security stripe */}
            <div
              className={`${
                compact ? '-mx-3.5 -mt-0.5 px-3.5 py-1.5 text-[8px]' : '-mx-5 -mt-1 px-5 py-2 text-[9px]'
              } bg-white/10 flex items-center justify-between font-mono tracking-[0.12em] text-white/90`}
            >
              <span>SECURE NFC</span>
              <span>ID {tapCareId}</span>
            </div>

            <div className={compact ? 'my-auto space-y-1.5 py-1' : 'my-auto space-y-2 py-2'}>
              <p className={`font-display font-bold tracking-tight ${compact ? 'text-[10.5px]' : 'text-xs sm:text-sm'}`}>
                YOUR HEALTH. ONE TAP AWAY.
              </p>
              <div
                className={`rounded-lg bg-white/10 ${
                  compact ? 'p-2 space-y-0.5 text-[8px]' : 'p-2.5 space-y-1 text-[9px]'
                } leading-snug text-white/85`}
              >
                <p className="font-semibold text-[#6990ED] uppercase tracking-[0.1em] text-[7.5px]">
                  Emergency Access
                </p>
                <p>1. Tap on any NFC phone or scan the front QR.</p>
                <p>2. Only opted-in emergency info is shown publicly.</p>
                {!compact && <p>3. Full records stay private behind patient consent.</p>}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <img
                src={TAPCARE_LOGO_LIGHT}
                alt="TapCare"
                className={`${compact ? 'h-4' : 'h-4.5'} w-auto object-contain`}
              />
              <span className="text-[8px] text-white/70 truncate">support@tapcareforyou.com</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
