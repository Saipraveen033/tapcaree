import { useState } from 'react';
import { ArrowRight, Bluetooth, Check, CircleDot, HeartPulse, Moon, ShieldAlert, Smartphone, Sparkles } from 'lucide-react';
import { SMART_RING_IMAGE } from '../lib/constants';
import type { AppView } from '../lib/types';

interface SmartRingPageProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

const RING_COLORS = [
  { id: 'midnight', name: 'Midnight Navy', ringCss: 'linear-gradient(135deg, #08162E 0%, #1746C8 60%, #0A1D42 100%)' },
  { id: 'titanium', name: 'Brushed Titanium', ringCss: 'linear-gradient(135deg, #475569 0%, #CBD5E1 48%, #334155 100%)' },
  { id: 'obsidian', name: 'Obsidian Slate', ringCss: 'linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #020617 100%)' },
  { id: 'arctic', name: 'Signal Blue Trim', ringCss: 'linear-gradient(135deg, #1746C8 0%, #6990ED 52%, #08162E 100%)' },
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
  const [angle, setAngle] = useState<'front' | 'side' | '360'>('front');

  const transformStyle =
    angle === 'front'
      ? 'rotateX(18deg) rotateY(0deg)'
      : angle === 'side'
        ? 'rotateX(14deg) rotateY(58deg)'
        : 'rotateX(36deg) rotateY(-28deg)';

  return (
    <div className="bg-white text-[#08162E]">
      {/* Hero */}
      <section className="py-20 lg:py-24 bg-[#F4F7FC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1746C8] font-semibold">
              TapCare Wearables · Product Concept &amp; Platform Preview
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#08162E]">
              TapCare Smart Health Ring
            </h1>
            <p className="font-display text-xl font-semibold text-[#1746C8]">
              Powerful Health Insights. In a Simple Ring.
            </p>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              An ultra-minimalist titanium smart ring concept built for continuous comfort—capturing supported
              heart-rate, sleep, and activity readings that synchronize over Bluetooth to TapCare Care AI.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('landing', 'contact')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Join Waitlist <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('watch')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-slate-300 hover:border-[#2361F3] text-[#08162E] text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Compare With Watch
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Pricing: <strong>Coming Soon</strong> · Screen-free comfort with TapCare companion sync.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-[0_24px_56px_-24px_rgba(8,22,46,0.22)]">
              <img
                src={SMART_RING_IMAGE}
                alt="TapCare Smart Health Ring product render"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover aspect-[4/3]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Finish & Angle Preview */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-blue-50/60 p-10 flex flex-col items-center justify-center min-h-[360px]">
              <div style={{ perspective: '900px' }}>
                <div
                  className="w-56 h-56 rounded-full p-7 shadow-[0_28px_50px_-14px_rgba(8,22,46,0.38)] transition-transform duration-500 ease-out flex items-center justify-center relative"
                  style={{
                    background: selectedColor.ringCss,
                    transform: transformStyle,
                  }}
                >
                  <div className="w-full h-full rounded-full bg-[#F4F7FC] shadow-inner flex items-center justify-center relative">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#3772FF] shadow-[0_0_14px_4px_rgba(55,114,255,0.65)] absolute top-4" />
                    <span className="font-mono text-[11px] font-semibold text-slate-500 uppercase tracking-widest">
                      {angle} view
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-xs font-medium text-slate-600 mt-8">
                Finish: <strong className="text-[#08162E]">{selectedColor.name}</strong>
              </p>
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
