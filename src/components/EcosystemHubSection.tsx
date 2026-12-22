import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  Building2,
  CreditCard,
  FileText,
  HeartPulse,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Watch,
  CircleDot,
} from 'lucide-react';
import { SMART_RING_IMAGE, SMART_WATCH_IMAGE, TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { AppView } from '../lib/types';

interface EcosystemHubSectionProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

type WorkflowKey = 'monitoring' | 'reminders' | 'doctor';

const WORKFLOWS: Record<WorkflowKey, { title: string; subtitle: string; steps: string[] }> = {
  monitoring: {
    title: 'Health Monitoring',
    subtitle: 'Continuous supported readings organized cleanly for patients and authorized clinicians.',
    steps: [
      'Patient wears the TapCare Smart Watch or Ring.',
      'Wearable collects supported health readings.',
      'Readings synchronize with the TapCare application.',
      'Care AI organizes the information and identifies trends.',
      'Patient views health updates inside the patient portal.',
      'Relevant updates can be shared with an authorized doctor.',
    ],
  },
  reminders: {
    title: 'Medicine Reminders',
    subtitle: 'TapCare’s signature connected workflow from verified prescription to wrist response.',
    steps: [
      'Patient uploads a prescription.',
      'Care AI extracts medication instructions.',
      'Patient verifies and confirms the schedule.',
      'Care AI synchronizes the schedule with the smartwatch.',
      'Watch vibrates at the scheduled time.',
      'Medicine reminder appears on the watch screen.',
      'Patient marks the medicine as taken, skipped, or remind later.',
      'Medication status updates in the patient portal.',
    ],
  },
  doctor: {
    title: 'Health Updates to Doctors',
    subtitle: 'Strictly permission-based clinical sharing—never automatic exposure of private records.',
    steps: [
      'Wearable collects supported health information.',
      'Data synchronizes with the patient’s TapCare account.',
      'Patient reviews the summarized information.',
      'Patient explicitly authorizes sharing with their doctor.',
      'Doctor views relevant health trends in the doctor portal.',
    ],
  },
};

const ECOSYSTEM_NODES: {
  id: string;
  label: string;
  x: number;
  y: number;
  view?: AppView;
  sectionId?: string;
  desc: string;
}[] = [
  { id: 'careai', label: 'Care AI', x: 50, y: 10, view: 'care-ai', desc: 'Plain-language report summaries, prescription understanding, and document chat.' },
  { id: 'watch', label: 'Smart Health Watch', x: 82, y: 20, view: 'watch', desc: 'Wrist-worn vibration medicine reminders, wellness tracking, and manual SOS.' },
  { id: 'ring', label: 'Smart Health Ring', x: 90, y: 50, view: 'ring', desc: 'Low-profile comfort band designed for heart-rate, sleep, and activity trends.' },
  { id: 'card', label: 'Smart NFC Card', x: 80, y: 80, view: 'store', desc: 'Physical NFC + privacy-first QR medical identity card—no app needed to scan.' },
  { id: 'emergency', label: 'Emergency Contacts', x: 50, y: 90, sectionId: 'emergency-assistance', desc: 'Manual SOS notifications and patient-approved emergency medical profile.' },
  { id: 'hospital', label: 'Hospital Portal', x: 20, y: 80, view: 'hospital', desc: 'Departments, staff directories, and enterprise analytics dashboard.' },
  { id: 'doctor', label: 'Doctor Portal', x: 10, y: 50, view: 'doctor', desc: 'Consent-gated patient lookup, report summaries, and clinical trend review.' },
  { id: 'patient', label: 'Patient Portal', x: 18, y: 20, view: 'patient', desc: 'Unified dashboard for vault, reminders, appointments, family, and orders.' },
  { id: 'vault', label: 'Medical Vault', x: 34, y: 11, view: 'patient', desc: 'Organized encrypted storage for lab reports, scans, prescriptions, and bills.' },
];

export function EcosystemHubSection({ onNavigate }: EcosystemHubSectionProps) {
  const [workflow, setWorkflow] = useState<WorkflowKey>('reminders');
  const [selectedNode, setSelectedNode] = useState(ECOSYSTEM_NODES[0]);
  const [caregiverPermissions, setCaregiverPermissions] = useState({
    reminders: true,
    healthSummary: false,
    emergencyAlerts: true,
  });

  const activeWf = WORKFLOWS[workflow];

  return (
    <>
      {/* THREE PILLARS */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Three Core Pillars</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              AI intelligence, smart wearables &amp; connected care
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="tc-hover-card rounded-2xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#2361F3] text-white flex items-center justify-center mb-5">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="font-mono text-xs text-[#1746C8] font-semibold uppercase tracking-wider mb-1">Pillar 01</p>
                <h3 className="font-display text-2xl font-bold text-[#08162E] mb-3">Care AI</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Your intelligent healthcare assistant that helps you understand medical reports, organize prescriptions
                  and manage medicine reminders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('care-ai')}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1746C8] hover:underline cursor-pointer"
              >
                Discover Care AI <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="tc-hover-card rounded-2xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#08162E] text-white flex items-center justify-center mb-5">
                  <Watch className="w-5 h-5" />
                </div>
                <p className="font-mono text-xs text-[#1746C8] font-semibold uppercase tracking-wider mb-1">Pillar 02</p>
                <h3 className="font-display text-2xl font-bold text-[#08162E] mb-3">TapCare Wearables</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Smart Health Watch and Smart Health Ring designed to monitor selected health parameters and provide
                  timely connected updates.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-4 text-sm font-semibold text-[#1746C8]">
                <button type="button" onClick={() => onNavigate('watch')} className="hover:underline cursor-pointer">
                  Smart Watch →
                </button>
                <button type="button" onClick={() => onNavigate('ring')} className="hover:underline cursor-pointer">
                  Smart Ring →
                </button>
              </div>
            </div>

            <div className="tc-hover-card rounded-2xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#1746C8] text-white flex items-center justify-center mb-5">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <p className="font-mono text-xs text-[#1746C8] font-semibold uppercase tracking-wider mb-1">Pillar 03</p>
                <h3 className="font-display text-2xl font-bold text-[#08162E] mb-3">Connected Platform</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Connect patients, doctors, hospitals and emergency contacts through an authorized healthcare information
                  platform.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1746C8] hover:underline cursor-pointer"
              >
                Explore Smart Cards <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* CARE AI + WEARABLE INTEGRATION WORKFLOWS */}
      <section className="py-20 lg:py-24 bg-[#08162E] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6990ED] mb-2">
                Connected Experience
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Your Wearables. Your Care AI. One Connected Experience.
              </h2>
            </div>

            <div className="inline-flex flex-wrap gap-1.5 p-1 bg-white/10 rounded-xl self-start">
              {(
                [
                  { id: 'reminders', label: 'Medicine Reminders' },
                  { id: 'monitoring', label: 'Health Monitoring' },
                  { id: 'doctor', label: 'Doctor Updates' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkflow(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    workflow === tab.id ? 'bg-[#2361F3] text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-300 mb-8 max-w-2xl">{activeWf.subtitle}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeWf.steps.map((step, i) => (
              <div
                key={step}
                className="rounded-xl bg-white/6 border border-white/12 p-5 flex flex-col gap-3 hover:border-[#6990ED]/60 transition-colors"
              >
                <span className="font-mono text-xs font-bold text-[#6990ED]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="text-sm text-slate-100 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-400 mt-6 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#6990ED] shrink-0 mt-0.5" />
            <span>
              Private health information is never shared automatically with doctors or caregivers without explicit
              patient authorization.
            </span>
          </p>
        </div>
      </section>

      {/* INTERACTIVE ECOSYSTEM VISUALIZATION */}
      <section className="py-20 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-sm font-medium text-[#1746C8] mb-2">TapCare Platform Architecture</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              Every device, record &amp; portal connected
            </h2>
            <p className="text-sm text-slate-600 mt-3">
              Tap any node in the ecosystem diagram to see how it connects to the central TapCare Platform.
            </p>
          </div>

          <div className="relative max-w-4xl mx-auto aspect-[16/10] sm:aspect-[16/9] rounded-3xl border border-slate-200 bg-gradient-to-br from-[#F8FAFE] via-white to-[#EEF4FF] overflow-hidden">
            {/* Animated connecting SVG lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              {ECOSYSTEM_NODES.map((node) => {
                const isActive = selectedNode.id === node.id;
                return (
                  <line
                    key={node.id}
                    x1="50"
                    y1="50"
                    x2={node.x}
                    y2={node.y}
                    stroke={isActive ? '#2361F3' : '#CBD5E1'}
                    strokeWidth={isActive ? '0.6' : '0.35'}
                    strokeDasharray="1.8 1.5"
                  />
                );
              })}
            </svg>

            {/* Center TapCare Hub */}
            <div
              className="tc-pulse-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 px-5 py-4 rounded-2xl text-white text-center shadow-[0_18px_40px_-12px_rgba(23,70,200,0.55)] border border-white/25"
              style={{ background: 'linear-gradient(135deg, #08162E 0%, #1746C8 58%, #2361F3 100%)' }}
            >
              <img src={TAPCARE_LOGO_LIGHT} alt="TapCare Platform" className="h-6 sm:h-7 w-auto mx-auto object-contain" />
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-blue-100 mt-1.5">Platform Core</p>
            </div>

            {/* Interactive Nodes */}
            {ECOSYSTEM_NODES.map((node) => {
              const active = selectedNode.id === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNode(node)}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-semibold border transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#2361F3] text-white border-[#1746C8] shadow-md scale-105'
                      : 'bg-white text-[#08162E] border-slate-200 hover:border-[#6990ED]'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>

          <div className="max-w-3xl mx-auto mt-6 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#08162E]">{selectedNode.label}</p>
              <p className="text-xs text-slate-600 mt-0.5">{selectedNode.desc}</p>
            </div>
            {(selectedNode.view || selectedNode.sectionId) && (
              <button
                type="button"
                onClick={() => onNavigate(selectedNode.view || 'landing', selectedNode.sectionId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* HARDWARE & DIGITAL SHOWCASE */}
      <section className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-medium text-[#1746C8] mb-2">TapCare Products &amp; Services</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
                Complete connected hardware &amp; AI lineup
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-sm">
              Smart Watch, Smart Ring, and Care AI plans are currently in preview with pricing listed as Coming Soon.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="tc-hover-card group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="overflow-hidden">
                <img src={SMART_WATCH_IMAGE} alt="TapCare Smart Health Watch" className="tc-hover-media aspect-[4/3] w-full object-cover bg-slate-100" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[#1746C8] text-xs font-semibold mb-1">
                    <Watch className="w-3.5 h-3.5" /> Wearable
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#08162E]">Smart Health Watch</h3>
                  <p className="text-xs text-slate-600 mt-1.5">Vibration medicine reminders, wellness tracking &amp; manual SOS.</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#1746C8]">Coming Soon</span>
                  <button type="button" onClick={() => onNavigate('watch')} className="text-xs font-semibold text-[#08162E] hover:text-[#1746C8] cursor-pointer">
                    Explore →
                  </button>
                </div>
              </div>
            </div>

            <div className="tc-hover-card group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="overflow-hidden">
                <img src={SMART_RING_IMAGE} alt="TapCare Smart Health Ring" className="tc-hover-media aspect-[4/3] w-full object-cover bg-slate-100" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[#1746C8] text-xs font-semibold mb-1">
                    <CircleDot className="w-3.5 h-3.5" /> Wearable
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#08162E]">Smart Health Ring</h3>
                  <p className="text-xs text-slate-600 mt-1.5">Screen-free heart-rate, sleep, and activity insights via Bluetooth.</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#1746C8]">Coming Soon</span>
                  <button type="button" onClick={() => onNavigate('ring')} className="text-xs font-semibold text-[#08162E] hover:text-[#1746C8] cursor-pointer">
                    Explore →
                  </button>
                </div>
              </div>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1746C8] flex items-center justify-center mb-4">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div className="text-[#1746C8] text-xs font-semibold mb-1">Available Now</div>
                <h3 className="font-display text-lg font-bold text-[#08162E]">Smart Medical NFC Card</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Physical NFC + privacy-first QR medical identity card in Standard (PVC), Plus (Satin), and Premium (Metal).
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#08162E]">From ₹149</span>
                <button type="button" onClick={() => onNavigate('store')} className="text-xs font-semibold text-[#1746C8] hover:underline cursor-pointer">
                  Order Card →
                </button>
              </div>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-[#08162E] text-white flex items-center justify-center mb-4">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="text-[#1746C8] text-xs font-semibold mb-1">Digital Service</div>
                <h3 className="font-display text-lg font-bold text-[#08162E]">Care AI Assistant</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Basic, Premium &amp; Family tiers for report explanation, document vault organization, and medication alerts.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#1746C8]">Coming Soon</span>
                <button type="button" onClick={() => onNavigate('care-ai')} className="text-xs font-semibold text-[#08162E] hover:text-[#1746C8] cursor-pointer">
                  Open Care AI →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EMERGENCY ASSISTANCE & FAMILY CARE */}
      <section id="emergency-assistance" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Emergency Assistance System */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#1746C8] text-xs font-semibold uppercase tracking-wider mb-2">
                <PhoneCall className="w-4 h-4" />
                Emergency Assistance System
              </div>
              <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
                Because Every Second Matters.
              </h2>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                TapCare aims to help patients connect with their emergency contacts and provide authorized access to
                important medical information when assistance is needed.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6 text-sm text-slate-700">
                {[
                  'Manual SOS with confirm step',
                  'Emergency contact notifications',
                  'Verified blood group & allergies',
                  'QR / NFC emergency identity access',
                  'Permission-based location sharing',
                  'Recent available wearable context',
                ].map((f) => (
                  <div key={f} className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs font-medium">
                    <HeartPulse className="w-4 h-4 text-[#2361F3] shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 space-y-2 text-xs text-slate-500">
              <p>
                <strong>Workflow:</strong> Manual SOS / opt-in scan → Emergency alert initiated → Contacts notified →
                Authorized medical info displayed → Coordinate with nearby care providers.
              </p>
              <p>
                Note: Emergency alerts include false-positive confirmation steps. TapCare does not claim that wearables
                independently detect every medical emergency or guarantee medical outcomes.
              </p>
            </div>
          </div>

          {/* Family & Emergency Care */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#1746C8] text-xs font-semibold uppercase tracking-wider mb-2">
                <Users className="w-4 h-4" />
                Family &amp; Caregiver Permissions
              </div>
              <h3 className="font-display text-2xl font-bold text-[#08162E] tracking-tight">
                Support loved ones with consent
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Add authorized family caregivers to assist elderly parents or dependents—every permission remains under
                patient control.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  { key: 'reminders' as const, label: 'Receive medicine reminder alerts', Icon: Bell },
                  { key: 'healthSummary' as const, label: 'View patient-shared health updates', Icon: Activity },
                  { key: 'emergencyAlerts' as const, label: 'Receive SOS & emergency notifications', Icon: ShieldAlert },
                ].map((item) => {
                  const enabled = caregiverPermissions[item.key];
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setCaregiverPermissions((p) => ({ ...p, [item.key]: !p[item.key] }))
                      }
                      className="w-full px-4 py-3.5 rounded-xl border border-slate-200 hover:border-[#6990ED] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-[#08162E]">
                        <Icon className="w-4 h-4 text-[#2361F3] shrink-0" />
                        {item.label}
                      </span>
                      <span
                        className={`w-10 h-5 rounded-full relative transition-colors shrink-0 ${
                          enabled ? 'bg-[#2361F3]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                            enabled ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5 text-[#1746C8]" /> Shared schedules</span>
              <span className="inline-flex items-center gap-1"><Stethoscope className="w-3.5 h-3.5 text-[#1746C8]" /> Doctor visits</span>
              <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-[#1746C8]" /> Hospital care</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
