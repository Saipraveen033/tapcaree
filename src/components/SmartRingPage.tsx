import { useState } from 'react';
import {
  ArrowRight,
  Bluetooth,
  Check,
  CircleDot,
  HeartPulse,
  Moon,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SMART_RING_IMAGE, SMART_RING_VIDEO } from '../lib/constants';
import type { AppView } from '../lib/types';
import { SmartRing3D } from './SmartRing3D';

interface SmartRingPageProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

const RING_COLORS = [
  {
    id: 'midnight',
    name: 'Midnight Navy',
    outerColor: '#0E244F',
    innerColor: '#060E1F',
    metalness: 0.88,
    roughness: 0.24,
    ringCss: 'linear-gradient(135deg, #08162E 0%, #1746C8 60%, #0A1D42 100%)',
  },
  {
    id: 'titanium',
    name: 'Brushed Titanium',
    outerColor: '#94A3B8',
    innerColor: '#0F172A',
    metalness: 0.94,
    roughness: 0.28,
    ringCss: 'linear-gradient(135deg, #475569 0%, #CBD5E1 48%, #334155 100%)',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Slate',
    outerColor: '#1E293B',
    innerColor: '#090D16',
    metalness: 0.86,
    roughness: 0.2,
    ringCss: 'linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #020617 100%)',
  },
  {
    id: 'arctic',
    name: 'Signal Blue Trim',
    outerColor: '#1746C8',
    innerColor: '#08162E',
    metalness: 0.82,
    roughness: 0.22,
    ringCss: 'linear-gradient(135deg, #1746C8 0%, #6990ED 52%, #08162E 100%)',
  },
];

const RING_CAPABILITIES = [
  { name: 'Heart-rate trend monitoring', type: 'Supported (hardware PPG)' },
  { name: 'Sleep duration & recovery trends', type: 'Supported' },
  { name: 'Daily step & activity tracking', type: 'Supported' },
  { name: 'Bluetooth Low Energy app sync', type: 'Supported' },
  { name: 'Care AI plain-language summaries', type: 'Platform connected' },
  { name: 'SpO₂ optical estimation', type: 'Planned / hardware-dependent' },
  { name: 'Advanced clinician sharing pack', type: 'Planned (consent-gated)' },
];

export function SmartRingPage({ onNavigate }: SmartRingPageProps) {
  const [selectedColor, setSelectedColor] = useState(RING_COLORS[0]);
  const [angle, setAngle] = useState<'front' | 'side' | '360'>('360');
  const [muted, setMuted] = useState(true);

  return (
    <div className="bg-white text-[#08162E]">
      {/* Full-Bleed Background Video Hero */}
      <section className="relative overflow-hidden bg-[#08162E] text-white min-h-[520px] lg:min-h-[600px] flex items-center">
        {/* Background Video */}
        <video
          src={SMART_RING_VIDEO}
          poster={SMART_RING_IMAGE}
          autoPlay
          loop
          muted={muted}
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />

        {/* Directional dark navy-blue readability scrim */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,22,46,0.92) 0%, rgba(8,22,46,0.72) 48%, rgba(8,22,46,0.32) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(8,22,46,0.85), rgba(8,22,46,0))',
          }}
        />

        {/* Foreground Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 w-full">
          <div className="max-w-2xl space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6990ED] font-semibold">
              TapCare Wearables · Product Concept &amp; Platform Preview
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white">
              TapCare Smart Health Ring
            </h1>
            <p className="font-display text-xl sm:text-2xl font-semibold text-[#6990ED]">
              Powerful Health Insights. In a Simple Ring.
            </p>
            <p className="text-base sm:text-lg text-blue-100/95 leading-relaxed max-w-xl">
              An ultra-minimalist titanium smart ring concept built for continuous comfort—capturing supported
              heart-rate, sleep, and activity readings that synchronize over Bluetooth to TapCare Care AI.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('landing', 'contact')}
                className="tc-hover-btn group inline-flex items-center gap-2 px-6 py-3 bg-[#2361F3] hover:bg-[#3772FF] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Join Waitlist <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('watch')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Compare With Watch
              </button>
            </div>
            <p className="text-xs text-blue-200/85">
              Pricing: <strong className="text-white">Coming Soon</strong> · Screen-free comfort with TapCare companion sync.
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

      {/* Interactive 3D Smart Ring & Studio Preview */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/70 p-4 overflow-hidden">
              <SmartRing3D
                outerColor={selectedColor.outerColor}
                innerColor={selectedColor.innerColor}
                metalness={selectedColor.metalness}
                roughness={selectedColor.roughness}
                anglePreset={angle}
                autoRotate={angle === '360'}
                heightClass="h-[340px] sm:h-[400px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1 text-xs text-slate-500">
                <span>Drag to rotate 360° · Inner optical PPG sensor array</span>
                <span className="font-semibold text-[#08162E]">{selectedColor.name}</span>
              </div>
            </div>

            {/* Real Ring Studio Render Reference */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-4">
              <img
                src={SMART_RING_IMAGE}
                alt="TapCare Smart Health Ring studio hardware photography"
                referrerPolicy="no-referrer"
                className="w-28 h-20 object-cover rounded-xl shrink-0 border border-slate-200 bg-white"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider">Studio Hardware View</p>
                <p className="text-sm font-bold text-[#08162E] mt-0.5">Brushed Titanium &amp; Sapphire Sensors</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Photorealistic reference showing recessed inner optical sensors alongside the live 3D model above.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-7">
            <div>
              <p className="text-sm font-medium text-[#1746C8] mb-2">Interactive Preview</p>
              <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
                Explore finishes &amp; viewing angles
              </h2>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#08162E] uppercase tracking-wider mb-3">Viewing Angle</p>
              <div className="inline-flex gap-2 p-1 bg-slate-100 rounded-lg">
                {(['front', 'side', '360'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAngle(mode)}
                    className={`px-4 py-2 text-xs font-semibold rounded-md capitalize cursor-pointer transition-colors ${
                      angle === mode ? 'bg-white text-[#08162E] shadow-sm' : 'text-slate-600 hover:text-[#08162E]'
                    }`}
                  >
                    {mode === '360' ? '360° Angle' : `${mode} View`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#08162E] uppercase tracking-wider mb-3">Colour Options</p>
              <div className="grid grid-cols-2 gap-3">
                {RING_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                      selectedColor.id === c.id ? 'border-[#2361F3] bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-full shrink-0 border border-white/50" style={{ background: c.ringCss }} />
                    <span className="text-xs font-semibold text-[#08162E]">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Bluetooth className="w-4 h-4 text-[#2361F3]" />
                <span>BLE app sync</span>
              </div>
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#2361F3]" />
                <span>iOS &amp; Android ready</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2361F3]" />
                <span>Care AI summaries</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported vs Planned Table */}
      <section className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Specifications &amp; Roadmap Clarity</p>
            <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
              Hardware-supported vs. planned features
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <HeartPulse className="w-5 h-5 text-[#2361F3] mb-2" />
              <p className="font-display text-sm font-bold text-[#08162E]">Heart-Rate &amp; Recovery</p>
              <p className="text-xs text-slate-600 mt-1">Optical sensor architecture for calm resting trend visibility.</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <Moon className="w-5 h-5 text-[#2361F3] mb-2" />
              <p className="font-display text-sm font-bold text-[#08162E]">Lightweight Sleep Wear</p>
              <p className="text-xs text-slate-600 mt-1">Low-profile sculpted band built for comfortable overnight wear.</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <CircleDot className="w-5 h-5 text-[#2361F3] mb-2" />
              <p className="font-display text-sm font-bold text-[#08162E]">Seamless TapCare Sync</p>
              <p className="text-xs text-slate-600 mt-1">Links directly to your TapCare ID alongside Watch and NFC Card.</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-6 py-3.5 font-semibold text-[#08162E]">Capability</th>
                  <th className="px-6 py-3.5 font-semibold text-[#08162E]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RING_CAPABILITIES.map((cap) => (
                  <tr key={cap.name}>
                    <td className="px-6 py-3.5 font-medium text-[#08162E] flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#2361F3] shrink-0" />
                      {cap.name}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{cap.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 mt-4 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#1746C8] mt-0.5" />
            <span>
              Wearable readings depend on validated final hardware sensors and are intended for wellness awareness—not
              independent medical diagnosis.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
