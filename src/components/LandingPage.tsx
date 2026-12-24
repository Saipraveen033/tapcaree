import { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  FileText,
  HeartPulse,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  HERO_IMAGE,
  HOSPITAL_IMAGE,
  formatInr,
  generateSafeDocId,
} from '../lib/constants';
import { db } from '../lib/firebase';
import { GlowingEdgeCard } from './GlowingEdgeCard';
import type { AppView, CardProduct, CardTier, PlanAudience, SubscriptionPlan } from '../lib/types';
import { clampStr, isValidEmail } from '../lib/validation';
import { CardStoreSection } from './CardStoreSection';
import { EcosystemHubSection } from './EcosystemHubSection';
import { InsuranceClaimsSection } from './InsuranceClaimsSection';
import { SmartCard3D } from './SmartCard3D';

interface LandingPageProps {
  products: CardProduct[];
  plans: SubscriptionPlan[];
  onNavigate: (view: AppView, sectionId?: string) => void;
  onAddToCart: (product: CardProduct) => void;
  onCustomize: (tier: CardTier) => void;
  onSelectPlan: (plan: SubscriptionPlan) => void;
}

export function LandingPage({
  products,
  plans,
  onNavigate,
  onAddToCart,
  onCustomize,
  onSelectPlan,
}: LandingPageProps) {
  const [planAudience, setPlanAudience] = useState<PlanAudience>('patient');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Contact / Partnership enquiry form
  const [eqName, setEqName] = useState('');
  const [eqEmail, setEqEmail] = useState('');
  const [eqPhone, setEqPhone] = useState('');
  const [eqOrg, setEqOrg] = useState('');
  const [eqType, setEqType] = useState<'general' | 'doctor_partner' | 'hospital_partner' | 'support'>('general');
  const [eqMessage, setEqMessage] = useState('');
  const [eqSending, setEqSending] = useState(false);
  const [eqFeedback, setEqFeedback] = useState('');
  const [eqError, setEqError] = useState('');

  const filteredPlans = plans
    .filter((p) => p.active && p.audience === planAudience)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEqFeedback('');
    setEqError('');

    if (!clampStr(eqName, 120)) return setEqError('Please enter your name.');
    if (!isValidEmail(eqEmail)) return setEqError('Please enter a valid email address.');
    if (clampStr(eqMessage, 1500).length < 4) return setEqError('Please enter a short message.');

    setEqSending(true);
    try {
      const id = generateSafeDocId('enq');
      const payload: Record<string, unknown> = {
        name: clampStr(eqName, 120),
        email: clampStr(eqEmail, 180),
        type: eqType,
        message: clampStr(eqMessage, 1500),
        status: 'new',
        createdAt: serverTimestamp(),
      };
      if (eqPhone.trim()) payload.phone = clampStr(eqPhone, 24);
      if (eqOrg.trim()) payload.organization = clampStr(eqOrg, 140);

      await setDoc(doc(db, 'enquiries', id), payload);
      setEqFeedback('Thank you. Your enquiry has been logged and our team will reach out shortly.');
      setEqName('');
      setEqEmail('');
      setEqPhone('');
      setEqOrg('');
      setEqMessage('');
    } catch {
      setEqError('Unable to submit your enquiry right now. Please try again.');
    } finally {
      setEqSending(false);
    }
  };

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-white pt-10 pb-16 lg:pt-16 lg:pb-24 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="tc-hero-item text-sm font-medium text-[#1746C8]">
                Connected Healthcare Ecosystem · Your Health. One Tap Away.
              </p>

              <h1
                className="tc-hero-item tc-delay-1 font-display font-extrabold text-[#08162E] tracking-tight leading-[1.06]"
                style={{ fontSize: 'clamp(2.5rem, 4.8vw, 4.1rem)', textWrap: 'balance' }}
              >
                Your Health. <span className="tc-gradient-text-flow">Connected in One Place.</span>
              </h1>

              <p className="tc-hero-item tc-delay-2 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Meet the future of connected healthcare with TapCare. Manage your medical records, understand your
                health with Care AI, monitor your wellness through smart wearables and stay connected to your
                healthcare providers.
              </p>

              <div className="tc-hero-item tc-delay-3 flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('store')}
                  className="tc-hover-btn group inline-flex items-center gap-2 px-5 py-3 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Explore TapCare
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('care-ai')}
                  className="tc-hover-outline inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#2361F3]/40 hover:border-[#2361F3] text-[#1746C8] text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Discover Care AI
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('watch')}
                  className="tc-hover-outline inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 hover:border-[#2361F3] hover:text-[#1746C8] text-[#08162E] text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Explore Smart Wearables
                </button>
              </div>

              <div className="tc-hero-item tc-delay-4 pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 border-t border-slate-200 max-w-lg">
                <span>Care AI Assistant</span>
                <span aria-hidden="true">·</span>
                <span>Smart Watch &amp; Ring</span>
                <span aria-hidden="true">·</span>
                <span>NFC &amp; QR Medical Card</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative">
                <SmartCard3D
                  patientName="Aarav Sharma"
                  tapCareId="TC-CARE-2026"
                  bloodGroup="O+"
                  emergencyContact="+91 98765 43210"
                  primaryColor="#1746C8"
                  accentColor="#3772FF"
                  finish="satin"
                  tierLabel="Smart Card"
                  autoFloat
                  autoRotate
                  heightClass="h-[380px] sm:h-[460px]"
                />
                <div className="px-4 pt-1 flex items-center justify-center gap-4 text-xs text-slate-500">
                  <span>Auto-rotating 360° preview · Drag to inspect</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('studio')}
                    className="font-semibold text-[#1746C8] hover:underline cursor-pointer"
                  >
                    Customize yours
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* At-a-glance platform specifications */}
          <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="font-display text-base font-bold text-[#08162E]">Zero App Required</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Works natively on NFC-enabled Android &amp; iOS phones or any camera via QR scan.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#08162E]">ISO/IEC 7810 ID-1</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Standard wallet size (85.6 × 53.98 mm) in matte PVC, polycarbonate, or brushed metal.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#08162E]">Opt-In Emergency View</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Only name, blood group, contact, and optional critical note appear on public scans.
              </p>
            </div>
            <div>
              <p className="font-display text-base font-bold text-[#08162E]">3 Connected Portals</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Dedicated Patient, Doctor, and Hospital experiences synced in real time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Pillars, Care AI + Wearables Integration, Ecosystem Diagram, Product Lineup, Emergency & Family Care */}
      <EcosystemHubSection onNavigate={onNavigate} />

      {/* About TapCare */}
      <section id="about" className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="group tc-hover-card lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[340px]">
              <img
                src={HERO_IMAGE}
                alt="TapCare smart NFC medical card in a modern healthcare setting"
                className="tc-hover-media w-full h-full object-cover object-top"
              />
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div>
                <p className="text-sm font-medium text-[#1746C8] mb-2">About TapCare</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
                  Building a More Connected Healthcare Future.
                </h2>
              </div>

              <p className="text-base text-slate-600 leading-relaxed">
                TapCare simplifies healthcare information management by uniting physical NFC smart medical cards,
                dynamic QR identity links, secure cloud health vaults, and AI-assisted report literacy in one calm
                ecosystem. No more carrying bulky folders to clinics or losing urgent prescription history during
                emergencies.
              </p>

              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                  <span><strong>NTAG213 &amp; NTAG216 NFC Chips:</strong> Instant tap response paired with laser-etched fallback QR code.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                  <span><strong>Strict Privacy Boundaries:</strong> Private lab reports and history stay locked behind authenticated ownership.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                  <span><strong>Built for Indian Healthcare:</strong> Cashfree UPI-verified checkout, family profiles, and hospital-ready portals.</span>
                </li>
              </ul>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                <div>
                  <h3 className="font-display text-base font-bold text-[#08162E] mb-1.5">Our Mission</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Make healthcare information more accessible, connected and manageable for families and clinicians.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#08162E] mb-1.5">Our Vision</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Build a connected healthcare ecosystem where patients securely manage and share medical information
                    on their own terms.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-[#08162E] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-sm font-medium text-[#6990ED] mb-2">How TapCare Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              From card design to connected care in four steps
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: '01.',
                title: 'Choose & Customize',
                body: 'Pick Standard, Plus, or Premium and preview your NFC medical card live in the 3D studio.',
              },
              {
                num: '02.',
                title: 'Order & Track',
                body: 'Place your order with Cashfree UPI-verified checkout and track manufacturing through delivery.',
              },
              {
                num: '03.',
                title: 'Set Privacy Controls',
                body: 'Upload reports to your private vault and choose exactly what shows on your emergency QR link.',
              },
              {
                num: '04.',
                title: 'Tap in Care Moments',
                body: 'First responders view opted-in emergency info while doctors access records only with consent.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t border-slate-700 pt-6">
                <p className="font-mono text-sm font-semibold text-[#6990ED] mb-3 tabular-nums">{step.num}</p>
                <h3 className="font-display text-lg font-bold mb-2">{step.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Module 2 Inline: Smart Medical Card Store */}
      <CardStoreSection
        products={products}
        onAddToCart={onAddToCart}
        onCustomize={onCustomize}
      />

      {/* Healthcare Features Asymmetric Bento Grid */}
      <section id="features" className="py-20 lg:py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Healthcare Features</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              Built for privacy, clarity, and rapid clinical access
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-8 flex flex-col justify-between">
              <div>
                <Sparkles className="w-6 h-6 text-[#2361F3] mb-4" />
                <h3 className="font-display text-2xl font-bold text-[#08162E] mb-2">
                  AI-Assisted Medical Report Understanding
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  Upload PDF lab reports, prescriptions, or imaging documents inside the Patient Dashboard to receive
                  plain-language summaries, medical term explanations, and thoughtful questions to ask your doctor.
                  Informational only—never replaces clinical diagnosis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('patient')}
                className="mt-6 self-start inline-flex items-center gap-1.5 text-sm font-semibold text-[#1746C8] hover:underline cursor-pointer"
              >
                Open Patient Vault <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-7">
              <QrCode className="w-6 h-6 text-[#2361F3] mb-4" />
              <h3 className="font-display text-lg font-bold text-[#08162E] mb-2">Privacy-First QR &amp; NFC</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Public scans only display fields you explicitly publish: name, blood group, emergency contact, and an
                optional critical note.
              </p>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-7">
              <Lock className="w-6 h-6 text-[#2361F3] mb-4" />
              <h3 className="font-display text-lg font-bold text-[#08162E] mb-2">Role-Based Access Control</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Separate Patient, Doctor, Hospital, and Admin experiences governed by verified Firebase Auth and strict
                Firestore security rules.
              </p>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-7">
              <FileText className="w-6 h-6 text-[#2361F3] mb-4" />
              <h3 className="font-display text-lg font-bold text-[#08162E] mb-2">Organized Document Vault</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Store lab reports, prescriptions, discharge summaries, and vaccinations sorted neatly by category and
                date.
              </p>
            </div>

            <div className="tc-hover-card bg-white border border-slate-200 rounded-2xl p-7">
              <Smartphone className="w-6 h-6 text-[#2361F3] mb-4" />
              <h3 className="font-display text-lg font-bold text-[#08162E] mb-2">Medicine Reminders &amp; Family</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Track daily medication schedules and manage dependent family member TapCare profiles from one account.
              </p>
            </div>
          </div>

          {/* Privacy Architecture Detail Strip */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 border-t border-slate-200">
            <div>
              <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider mb-1.5">Public Emergency Tap</p>
              <h4 className="font-display text-base font-bold text-[#08162E] mb-1.5">Only what you opt to share</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Responders can only view your display name, blood group, emergency contact with direct call button, and
                an optional critical note—and you can turn it off anytime.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider mb-1.5">Private Patient Vault</p>
              <h4 className="font-display text-base font-bold text-[#08162E] mb-1.5">Locked to your account</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Lab reports, prescriptions, imaging files, chronic conditions, and reminders are restricted strictly to
                your authenticated Firebase user ID.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider mb-1.5">Doctor &amp; Hospital Access</p>
              <h4 className="font-display text-base font-bold text-[#08162E] mb-1.5">Consent-gated clinical flow</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Physicians and hospital teams cannot browse private history blindly. Every lookup respects patient
                authorization and role-based access rules.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why TapCare / Partners / Patient, Doctor, Hospital Solutions */}
      <section id="partners" className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-sm font-medium text-[#1746C8] mb-2">Healthcare Ecosystem</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
                  Designed for patients, doctors, clinics and hospitals
                </h2>
              </div>

              <div className="space-y-5">
                <div className="flex gap-4 pb-5 border-b border-slate-200">
                  <HeartPulse className="w-5 h-5 text-[#2361F3] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#08162E]">Patient Benefits</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Carry verified emergency info without an app, understand lab reports clearly, and control every
                      field shared with clinicians.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 pb-5 border-b border-slate-200">
                  <Stethoscope className="w-5 h-5 text-[#2361F3] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#08162E]">Doctor Benefits</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Manage daily appointments, issue structured prescriptions, and review longitudinal medical history
                      with patient consent.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <Building2 className="w-5 h-5 text-[#2361F3] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#08162E]">Hospital Solutions</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Centralize department directories, doctor &amp; staff onboarding, analytics, and emergency bay
                      identity verification.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('doctor')}
                  className="px-4 py-2 text-xs font-semibold text-[#08162E] bg-white border border-slate-300 hover:border-[#2361F3] rounded-lg cursor-pointer"
                >
                  Open Doctor Portal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('hospital')}
                  className="px-4 py-2 text-xs font-semibold text-[#08162E] bg-white border border-slate-300 hover:border-[#2361F3] rounded-lg cursor-pointer"
                >
                  Open Hospital Console
                </button>
              </div>
            </div>

            <div className="group tc-hover-card lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-white min-h-[340px]">
              <img
                src={HOSPITAL_IMAGE}
                alt="Connected hospital and clinic healthcare ecosystem using TapCare"
                className="tc-hover-media w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Two Types of Insurance Claims */}
      <InsuranceClaimsSection />

      {/* Module 7: Configurable Pricing Plans */}
      <section id="pricing" className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-sm font-medium text-[#1746C8] mb-2">Subscription Pricing</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
                Transparent plans for individuals and institutions
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(['patient', 'doctor', 'clinic', 'hospital'] as PlanAudience[]).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setPlanAudience(aud)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                    planAudience === aud ? 'bg-white text-[#08162E] shadow-sm' : 'text-slate-600 hover:text-[#08162E]'
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="tc-hover-card border border-slate-200 rounded-2xl p-7 flex flex-col justify-between bg-white"
              >
                <div>
                  <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider">{plan.audience}</p>
                  <h3 className="font-display text-2xl font-bold text-[#08162E] mt-1">{plan.name}</h3>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold text-[#08162E] tabular-nums">
                      {formatInr(plan.priceInr)}
                    </span>
                    <span className="text-sm text-slate-500">{plan.billingLabel}</span>
                  </div>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">{plan.description}</p>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <UserCheck className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  className="tc-hover-btn mt-8 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg cursor-pointer"
                >
                  {plan.priceInr === 0 ? 'Start Free' : 'Select Plan'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-sm font-medium text-[#1746C8] mb-2">FAQ</p>
            <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
              Privacy, cards &amp; clinical access
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-[#08162E]">{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact & Partnership Form */}
      <section id="contact" className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm font-medium text-[#1746C8]">Contact &amp; Partnerships</p>
              <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
                Partner with TapCare for your clinic or hospital
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Reach out for co-branded smart medical cards, doctor onboarding, hospital deployments, or patient
                support. Enquiries are routed directly to the TapCare partnerships and support team.
              </p>
              <div className="pt-4 border-t border-slate-200 space-y-2 text-sm text-slate-700">
                <p><strong>Website:</strong> tapcareforyou.com</p>
                <p><strong>Email:</strong> support@tapcareforyou.com</p>
                <p><strong>Security:</strong> Privacy-first opt-in QR/NFC architecture</p>
                <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
                  <ShieldCheck className="w-4 h-4 text-[#1746C8]" />
                  <span>Encrypted transport &amp; verified role-based permissions</span>
                </div>
              </div>
            </div>

            <GlowingEdgeCard mode="light" className="lg:col-span-7">
              <form
                onSubmit={handleEnquirySubmit}
                className="p-6 sm:p-8 space-y-4"
              >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={eqName}
                    onChange={(e) => setEqName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={eqEmail}
                    onChange={(e) => setEqEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone (Optional)</label>
                  <input
                    type="tel"
                    value={eqPhone}
                    onChange={(e) => setEqPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Enquiry Type</label>
                  <select
                    value={eqType}
                    onChange={(e) => setEqType(e.target.value as typeof eqType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="general">General Enquiry</option>
                    <option value="doctor_partner">Doctor Partnership</option>
                    <option value="hospital_partner">Hospital Partnership</option>
                    <option value="support">Support Request</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Clinic / Hospital (Optional)</label>
                <input
                  type="text"
                  value={eqOrg}
                  onChange={(e) => setEqOrg(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={eqMessage}
                  onChange={(e) => setEqMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              {eqError && <p className="text-xs text-red-700">{eqError}</p>}
              {eqFeedback && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {eqFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={eqSending}
                className="tc-hover-btn px-6 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {eqSending ? 'Sending...' : 'Send Enquiry'}
              </button>
              </form>
            </GlowingEdgeCard>
          </div>
        </div>
      </section>
    </div>
  );
}
