import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  Footprints,
  HeartPulse,
  Moon,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { SMART_WATCH_IMAGE, SMART_WATCH_VIDEO, TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { AppView } from '../lib/types';

interface SmartWatchPageProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

type WatchScreenId = 'home' | 'heart' | 'spo2' | 'sleep' | 'medicine' | 'sos' | 'careai';

const WATCH_SCREENS: { id: WatchScreenId; label: string; badge: string }[] = [
  { id: 'home', label: 'Home Screen', badge: 'Core UI' },
  { id: 'heart', label: 'Heart Rate', badge: 'Optical sensor' },
  { id: 'spo2', label: 'SpO₂ Monitor', badge: 'Hardware-dependent' },
  { id: 'sleep', label: 'Sleep Tracking', badge: 'Trend summary' },
  { id: 'medicine', label: 'Medicine Reminder', badge: 'Care AI Sync' },
  { id: 'sos', label: 'Emergency SOS', badge: 'Manual confirm' },
  { id: 'careai', label: 'Care AI Alert', badge: 'Notification' },
];

const FEATURE_MATRIX = [
  { feature: 'Heart-rate monitoring', status: 'Supported (optical PPG sensor)' },
  { feature: 'Step & daily activity tracking', status: 'Supported' },
  { feature: 'Sleep duration & trend tracking', status: 'Supported' },
  { feature: 'Medicine reminders & vibration alerts', status: 'Connected via TapCare Care AI' },
  { feature: 'Care AI notification summaries', status: 'Connected via companion app' },
  { feature: 'Manual Emergency SOS trigger', status: 'With false-positive confirmation step' },
  { feature: 'SpO₂ (blood oxygen) estimation', status: 'Where supported by selected hardware' },
];

export function SmartWatchPage({ onNavigate }: SmartWatchPageProps) {
  const [activeScreen, setActiveScreen] = useState<WatchScreenId>('medicine');
  const [medAction, setMedAction] = useState<'waiting' | 'taken' | 'snoozed' | 'skipped'>('waiting');
  const [sosState, setSosState] = useState<'idle' | 'confirm' | 'sent'>('idle');
  const [muted, setMuted] = useState(true);

  return (
    <div className="bg-white text-[#08162E]">
      {/* Full-Bleed Background Video Hero */}
      <section className="relative overflow-hidden bg-[#08162E] text-white min-h-[540px] lg:min-h-[620px] flex items-center">
        {/* Background Video */}
        <video
          src={SMART_WATCH_VIDEO}
          poster={SMART_WATCH_IMAGE}
          autoPlay
          loop
          muted={muted}
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />

        {/* Directional dark navy-blue readability scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,22,46,0.92) 0%, rgba(8,22,46,0.7) 46%, rgba(8,22,46,0.22) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(8,22,46,0.88), rgba(8,22,46,0))',
          }}
        />

        {/* Foreground Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 w-full">
          <div className="max-w-2xl space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6990ED] font-semibold">
              TapCare Wearables · Product Concept &amp; Platform Preview
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white">
              TapCare Smart Health Watch
            </h1>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#6990ED]">
              Your Health. On Your Wrist.
            </p>
            <p className="text-base sm:text-lg text-blue-100/95 leading-relaxed max-w-xl">
              Designed to deliver gentle vibration medicine reminders from verified prescriptions, organize daily
              wellness readings, surface Care AI notifications, and support manual Emergency SOS coordination.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('landing', 'contact')}
                className="tc-hover-btn group inline-flex items-center gap-2 px-6 py-3 bg-[#2361F3] hover:bg-[#3772FF] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Register Launch Interest <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('care-ai')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Explore Care AI Sync
              </button>
            </div>
            <p className="text-xs text-blue-200/85">
              Pricing: <strong className="text-white">Coming Soon</strong> · Simulated screen readings below are
              illustrative demo visuals, not real patient data.
            </p>
          </div>
        </div>

        {/* Subtle Sound Toggle */}
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute background video' : 'Mute background video'}
          className="absolute bottom-5 right-5 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08162E]/75 hover:bg-[#08162E] text-white text-xs font-semibold border border-white/20 backdrop-blur-md cursor-pointer transition-colors"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          {muted ? 'Unmute Video' : 'Sound On'}
        </button>
      </section>

      {/* Interactive 7-Screen Watch Mockup */}
      <section className="py-20 lg:py-24 bg-[#08162E] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6990ED] mb-2">Watch OS Interface</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Seven connected watch screens
              </h2>
            </div>
            <p className="text-sm text-slate-300 max-w-md">
              Select any screen to inspect how TapCare turns verified prescriptions and wearable trends into calm,
              glanceable wrist updates.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Screen Selector */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {WATCH_SCREENS.map((scr) => {
                const isActive = activeScreen === scr.id;
                return (
                  <button
                    key={scr.id}
                    type="button"
                    onClick={() => {
                      setActiveScreen(scr.id);
                      if (scr.id === 'sos') setSosState('idle');
                    }}
                    className={`w-full px-4 py-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#2361F3] border-[#3772FF] text-white'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="font-display text-sm font-semibold">{scr.label}</span>
                    <span className={`font-mono text-[10px] ${isActive ? 'text-blue-100' : 'text-[#6990ED]'}`}>
                      {scr.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Watch Bezel Frame */}
            <div className="lg:col-span-7 flex flex-col items-center justify-center">
              <div className="relative w-[300px] h-[356px] rounded-[60px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-800 p-4 border-2 border-slate-600/80 shadow-[0_32px_80px_-16px_rgba(35,97,243,0.45)] flex items-center justify-center">
                {/* Digital Crown */}
                <div className="absolute -right-2.5 top-24 w-2.5 h-12 rounded-r-lg bg-[#1746C8] border border-blue-400/50" />
                {/* Side Button */}
                <div className="absolute -right-2 top-44 w-2 h-9 rounded-r-md bg-slate-600" />

                {/* Inner OLED Screen */}
                <div className="w-full h-full rounded-[44px] bg-[#040B1A] border border-white/10 p-5 flex flex-col justify-between text-white overflow-hidden">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                    <img src={TAPCARE_LOGO_LIGHT} alt="TapCare" className="h-3.5 w-auto object-contain" />
                    <span>09:42</span>
                  </div>

                  {activeScreen === 'home' && (
                    <div className="my-auto text-center space-y-3">
                      <p className="font-display text-5xl font-extrabold tracking-tight tabular-nums">09:42</p>
                      <p className="text-xs text-[#6990ED] font-medium">Tue · Connected Demo Preview</p>
                      <div className="grid grid-cols-3 gap-2 pt-3 text-[10px]">
                        <div className="rounded-xl bg-white/8 p-2">
                          <HeartPulse className="w-3.5 h-3.5 text-[#6990ED] mx-auto mb-1" />
                          <span className="font-mono font-bold">72</span>
                        </div>
                        <div className="rounded-xl bg-white/8 p-2">
                          <Footprints className="w-3.5 h-3.5 text-[#6990ED] mx-auto mb-1" />
                          <span className="font-mono font-bold">6.4k</span>
                        </div>
                        <div className="rounded-xl bg-white/8 p-2">
                          <Clock className="w-3.5 h-3.5 text-[#6990ED] mx-auto mb-1" />
                          <span className="font-mono font-bold">7.5h</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeScreen === 'heart' && (
                    <div className="my-auto space-y-4 text-center">
                      <HeartPulse className="w-9 h-9 text-[#3772FF] mx-auto" />
                      <div>
                        <p className="font-mono text-4xl font-bold tabular-nums">
                          72 <span className="text-sm text-slate-400">bpm</span>
                        </p>
                        <p className="text-[11px] text-blue-200 mt-1">Resting trend preview</p>
                      </div>
                      <svg className="w-full h-12" viewBox="0 0 220 48" fill="none">
                        <path
                          d="M0 28 H40 L52 16 L64 40 L78 8 L92 36 L104 28 H220"
                          stroke="#3772FF"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}

                  {activeScreen === 'spo2' && (
                    <div className="my-auto space-y-3 text-center">
                      <Waves className="w-9 h-9 text-[#6990ED] mx-auto" />
                      <p className="font-mono text-4xl font-bold tabular-nums">
                        98<span className="text-lg text-slate-400">%</span>
                      </p>
                      <p className="text-xs font-medium text-blue-100">SpO₂ Preview</p>
                      <p className="text-[10px] text-slate-400 leading-snug">
                        Available only when supported by validated optical hardware. Not a diagnostic reading.
                      </p>
                    </div>
                  )}

                  {activeScreen === 'sleep' && (
                    <div className="my-auto space-y-3">
                      <div className="flex items-center justify-center gap-2 text-[#6990ED]">
                        <Moon className="w-5 h-5" />
                        <span className="text-xs font-semibold">Sleep Summary (Demo)</span>
                      </div>
                      <p className="text-center font-mono text-3xl font-bold tabular-nums">7h 28m</p>
                      <div className="space-y-1.5 text-[10px] text-slate-300">
                        <div className="flex justify-between">
                          <span>Light</span>
                          <span className="font-mono">4h 12m</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Deep</span>
                          <span className="font-mono">1h 48m</span>
                        </div>
                        <div className="flex justify-between">
                          <span>REM</span>
                          <span className="font-mono">1h 28m</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeScreen === 'medicine' && (
                    <div className="my-auto space-y-3 text-center">
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#6990ED]">
                        <BellRing className="w-3.5 h-3.5" />
                        Medicine Reminder
                      </div>
                      <p className="text-xs text-slate-200 leading-snug">
                        It&apos;s time for your scheduled medicine.
                      </p>
                      <p className="text-sm font-bold text-white">Morning Dose (Verified)</p>
                      <div className="space-y-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setMedAction('taken')}
                          className={`w-full py-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                            medAction === 'taken' ? 'bg-emerald-600 text-white' : 'bg-[#2361F3] hover:bg-[#3772FF]'
                          }`}
                        >
                          {medAction === 'taken' ? '✓ MARKED TAKEN' : 'TAKEN'}
                        </button>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMedAction('snoozed')}
                            className="py-1.5 rounded-xl text-[10px] font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
                          >
                            LATER
                          </button>
                          <button
                            type="button"
                            onClick={() => setMedAction('skipped')}
                            className="py-1.5 rounded-xl text-[10px] font-semibold bg-white/10 hover:bg-white/20 cursor-pointer"
                          >
                            SKIPPED
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeScreen === 'sos' && (
                    <div className="my-auto text-center space-y-3">
                      {sosState === 'idle' && (
                        <>
                          <AlertTriangle className="w-9 h-9 text-amber-400 mx-auto" />
                          <p className="text-sm font-bold">Emergency SOS</p>
                          <p className="text-[10px] text-slate-300 leading-snug">
                            Manual trigger with confirmation to avoid accidental alerts.
                          </p>
                          <button
                            type="button"
                            onClick={() => setSosState('confirm')}
                            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold cursor-pointer"
                          >
                            TAP FOR SOS
                          </button>
                        </>
                      )}
                      {sosState === 'confirm' && (
                        <>
                          <p className="text-xs font-bold text-amber-300">Confirm Emergency Alert?</p>
                          <p className="text-[10px] text-slate-300">
                            Alerts your opted-in emergency contacts with your TapCare ID.
                          </p>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setSosState('sent')}
                              className="py-2 rounded-xl bg-red-600 text-[10px] font-bold cursor-pointer"
                            >
                              CONFIRM
                            </button>
                            <button
                              type="button"
                              onClick={() => setSosState('idle')}
                              className="py-2 rounded-xl bg-white/15 text-[10px] font-bold cursor-pointer"
                            >
                              CANCEL
                            </button>
                          </div>
                        </>
                      )}
                      {sosState === 'sent' && (
                        <>
                          <CheckCircle2 className="w-9 h-9 text-emerald-400 mx-auto" />
                          <p className="text-xs font-bold">Preview Alert Logged</p>
                          <p className="text-[10px] text-slate-300">
                            Demo only—no real SMS or call was sent.
                          </p>
                          <button
                            type="button"
                            onClick={() => setSosState('idle')}
                            className="py-1.5 px-4 rounded-xl bg-white/15 text-[10px] cursor-pointer"
                          >
                            Reset
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {activeScreen === 'careai' && (
                    <div className="my-auto space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#6990ED]">
                        <Sparkles className="w-3.5 h-3.5" />
                        CARE AI UPDATE
                      </div>
                      <div className="rounded-xl bg-white/10 p-3 text-left space-y-1">
                        <p className="text-xs font-bold">Lab report summary ready</p>
                        <p className="text-[10px] text-slate-300 leading-snug">
                          Open the TapCare app to review plain-language notes and questions for your doctor.
                        </p>
                      </div>
                    </div>
                  )}

                  <p className="text-[9px] text-center font-mono text-slate-500">
                    {activeScreen === 'medicine' ? `Portal status: ${medAction}` : 'TapCare Watch UI Preview'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-5 text-center max-w-sm">
                Medicine reminder schedules originate strictly from verified prescriptions confirmed by the patient.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hardware Feature Clarity */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Hardware Transparency</p>
            <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
              Planned &amp; supported watch capabilities
            </h2>
          </div>
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-6 py-3.5 font-semibold text-[#08162E]">Feature</th>
                  <th className="px-6 py-3.5 font-semibold text-[#08162E]">Availability / Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FEATURE_MATRIX.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-6 py-4 font-medium text-[#08162E] flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#2361F3] shrink-0" />
                      {row.feature}
                    </td>
                    <td className="px-6 py-4 text-slate-600">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 mt-4 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#1746C8] mt-0.5" />
            <span>
              TapCare wearables do not claim to detect every medical emergency automatically and are not substitutes for
              clinical diagnostic equipment.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
