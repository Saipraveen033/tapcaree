import heroLifestyleImg from '../assets/images/tapcare_lifestyle_clean_1797942863864.jpg';
import hospitalSceneImg from '../assets/images/tapcare_hospital_clean_1797942865167.jpg';
import smartWatchImg from '../assets/images/tapcare_smart_watch_1797927592753.jpg';
import smartRingImg from '../assets/images/tapcare_smart_ring_1797927527436.jpg';
import type { CardFinish, CardProduct, OrderStatus, SubscriptionPlan } from './types';

export const ADMIN_EMAIL = 'chalamalasettisaipraveen07@gmail.com';
export const TAPCARE_LOGO = '/assets/tapcare-logo-trimmed.png';
export const TAPCARE_LOGO_LIGHT = '/assets/tapcare-logo-light.png';

export const HERO_IMAGE = heroLifestyleImg;
export const HOSPITAL_IMAGE = hospitalSceneImg;
export const SMART_WATCH_IMAGE = smartWatchImg;
export const SMART_WATCH_VIDEO = '/assets/aistudio/watch_ad_video-clean_8df80800.mp4';
export const SMART_RING_IMAGE = smartRingImg;
export const SMART_RING_VIDEO = '/assets/aistudio/Moon_Health_pindown.io_1797930934_11f5e47e.mp4';
export const INSURANCE_CLAIMS_VIDEO = '/assets/aistudio/Pinterest_pin_574771971204515760_667323ea.mp4';

export const CARD_IMAGES: Record<string, string> = {
  standard: '',
  plus: '',
  premium: '',
};

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'Order Placed',
  'Payment Confirmed',
  'Personalization in Progress',
  'Manufacturing',
  'Quality Check',
  'Dispatched',
  'Delivered',
];

export const DISCOUNT_CODES: Record<string, { type: 'percent' | 'flat'; value: number; label: string }> = {
  TAP10: { type: 'percent', value: 10, label: '10% off your card order' },
  HEALTH50: { type: 'flat', value: 50, label: '₹50 instant discount' },
  FAMILY15: { type: 'percent', value: 15, label: '15% off family card bundles' },
};

export const CARD_TEMPLATES: {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  finish: CardFinish;
  description: string;
}[] = [
  {
    id: 'core-blue',
    name: 'TapCare Core Blue',
    primaryColor: '#1746C8',
    accentColor: '#3772FF',
    finish: 'matte',
    description: 'Signature medical cobalt gradient with crisp white laser engraving',
  },
  {
    id: 'midnight-navy',
    name: 'Midnight Navy',
    primaryColor: '#08162E',
    accentColor: '#2361F3',
    finish: 'satin',
    description: 'Deep executive navy shell with signal blue pulse detail',
  },
  {
    id: 'arctic-clinical',
    name: 'Signal Blue',
    primaryColor: '#2361F3',
    accentColor: '#6990ED',
    finish: 'matte',
    description: 'High-visibility sky-to-core gradient for rapid emergency recognition',
  },
  {
    id: 'titanium-slate',
    name: 'Brushed Steel',
    primaryColor: '#1E293B',
    accentColor: '#6990ED',
    finish: 'brushed-metal',
    description: 'Anisotropic brushed metallic finish designed for TapCare Premium',
  },
];

export const DEFAULT_PRODUCTS: CardProduct[] = [
  {
    id: 'tapcare-standard',
    slug: 'standard',
    name: 'TapCare Standard',
    priceInr: 149,
    description:
      'Essential waterproof PVC smart medical identity card with high-contrast QR code and tap-to-view emergency identity.',
    features: [
      'Dynamic privacy-first QR code',
      'NFC NTAG213 chip (1-tap phone scan)',
      'Custom patient name & blood group print',
      'Water & scratch resistant PVC core',
    ],
    nfcEnabled: true,
    qrEnabled: true,
    material: 'Medical-Grade Matte PVC',
    dispatchEstimate: 'Ships in 3–5 business days',
    imageUrl: CARD_IMAGES.standard,
    stock: 250,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'tapcare-plus',
    slug: 'plus',
    name: 'TapCare Plus',
    priceInr: 299,
    description:
      'Dual-frequency NFC card with satin polycarbonate finish, custom color studio themes, and emergency contact embossing.',
    features: [
      'Extended-range NTAG216 NFC chip',
      'Laser-etched QR & TapCare ID',
      'Choice of 4 studio color templates',
      'Anti-bend polycarbonate body',
    ],
    nfcEnabled: true,
    qrEnabled: true,
    material: 'Satin Layered Polycarbonate',
    dispatchEstimate: 'Ships in 2–4 business days',
    imageUrl: CARD_IMAGES.plus,
    stock: 180,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'tapcare-premium',
    slug: 'premium',
    name: 'TapCare Premium',
    priceInr: 599,
    description:
      'Signature anodized metal-core medical card featuring brushed metallic textures, priority dispatch, and lifetime card replacement cover.',
    features: [
      'High-speed hybrid NFC + precision QR',
      'Brushed stainless steel & polymer core',
      'Priority laser personalization & dispatch',
      '1 free replacement card if lost',
    ],
    nfcEnabled: true,
    qrEnabled: true,
    material: 'Brushed Metal Composite',
    dispatchEstimate: 'Priority dispatch in 1–2 business days',
    imageUrl: CARD_IMAGES.premium,
    stock: 90,
    active: true,
    sortOrder: 3,
  },
];

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'patient-free',
    audience: 'patient',
    name: 'FREE',
    priceInr: 0,
    billingLabel: 'forever',
    description: 'Essential digital medical identity and emergency QR access.',
    features: ['Digital TapCare ID', 'Opt-in emergency profile', 'Up to 5 document uploads', 'Medicine reminders'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'patient-plus',
    audience: 'patient',
    name: 'PLUS',
    priceInr: 999,
    billingLabel: '/year',
    description: 'Complete personal health record vault with AI report explanations.',
    features: ['Unlimited medical reports', 'AI plain-language report summaries', 'Consent-based doctor sharing', 'Priority card replacement'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'patient-family',
    audience: 'patient',
    name: 'FAMILY',
    priceInr: 1499,
    billingLabel: '/year',
    description: 'Connected medical profiles for up to 5 household members.',
    features: ['Up to 5 family profiles', 'Shared emergency contact network', 'Unlimited vault & AI summaries', '15% discount on smart cards'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'doctor-basic',
    audience: 'doctor',
    name: 'BASIC',
    priceInr: 999,
    billingLabel: '/month',
    description: 'Digital prescription pad and patient schedule for solo practitioners.',
    features: ['Up to 250 active patients', 'Digital prescriptions', 'Appointment calendar', 'Consent-gated record viewer'],
    active: true,
    sortOrder: 4,
  },
  {
    id: 'doctor-pro',
    audience: 'doctor',
    name: 'PRO',
    priceInr: 1999,
    billingLabel: '/month',
    description: 'Full clinical suite with analytics and multi-location support.',
    features: ['Unlimited patients', 'Report comparison timeline', 'Clinic analytics dashboard', 'Priority onboarding support'],
    active: true,
    sortOrder: 5,
  },
  {
    id: 'clinic-starter',
    audience: 'clinic',
    name: 'STARTER',
    priceInr: 2499,
    billingLabel: '/month',
    description: 'Structured digital intake for single-specialty clinics.',
    features: ['Up to 3 doctors', 'Front-desk check-in queue', 'Shared prescription templates', 'Patient SMS/email hooks'],
    active: true,
    sortOrder: 6,
  },
  {
    id: 'clinic-growth',
    audience: 'clinic',
    name: 'GROWTH',
    priceInr: 5999,
    billingLabel: '/month',
    description: 'Multi-doctor clinic platform with NFC desk reader support.',
    features: ['Up to 10 doctors', 'NFC card patient check-in', 'Custom department analytics', 'Role-based staff accounts'],
    active: true,
    sortOrder: 7,
  },
  {
    id: 'clinic-enterprise',
    audience: 'clinic',
    name: 'ENTERPRISE',
    priceInr: 15000,
    billingLabel: '/month',
    description: 'Configurable multi-branch network tier (₹10,000–₹20,000/month).',
    features: ['Up to 30 doctors & branches', 'API & EHR webhook integration', 'Dedicated success manager', 'Custom smart card branding'],
    active: true,
    sortOrder: 8,
  },
  {
    id: 'hospital-base',
    audience: 'hospital',
    name: 'HOSPITAL NETWORK',
    priceInr: 25000,
    billingLabel: '/month starting',
    description: 'Enterprise hospital command portal starting at ₹25,000/month.',
    features: ['Unlimited doctors & departments', 'Staff RBAC & audit trail', 'Emergency bay TapCare access', 'Custom SLA & HL7/FHIR readiness'],
    active: true,
    sortOrder: 9,
  },
];

export const FAQ_ITEMS = [
  {
    q: 'What is TapCare?',
    a: 'TapCare is a connected HealthTech ecosystem uniting smart NFC/QR medical identity cards, Care AI document understanding, digital medical vaults, planned smart health wearables, medicine reminders, and consent-based portals for patients, doctors, and hospitals.',
  },
  {
    q: 'What is Care AI?',
    a: 'Care AI is TapCare’s personal AI healthcare literacy assistant. It helps you summarize lab reports, explain medical terms in plain language, organize prescriptions, prepare questions for your doctor, and manage confirmed medication schedules—without diagnosing diseases or prescribing treatments.',
  },
  {
    q: 'How does Care AI understand medical reports?',
    a: 'Inside the Care AI workspace or Patient Dashboard, you can upload PDF reports, images, or paste report text. Care AI extracts key observations, highlights values outside the document’s listed reference range, explains clinical terminology, and suggests follow-up questions for a qualified physician.',
  },
  {
    q: 'Can Care AI remind me to take medicines?',
    a: 'Yes. Once you verify extracted prescription details and confirm the timing (morning, afternoon, night, or custom), Care AI creates a structured reminder schedule with Taken, Remind Later, and Skipped actions—never relying on unverified AI extraction alone.',
  },
  {
    q: 'Does the Smart Watch provide medicine reminders and vibration alerts?',
    a: 'The TapCare Smart Health Watch is designed to receive confirmed medication schedules from the TapCare platform, vibrate at the scheduled time, display medicine details, and allow quick Taken, Skipped, or Remind Later responses that sync back to the patient portal.',
  },
  {
    q: 'What health parameters can the Smart Watch monitor?',
    a: 'Depending on the selected hardware configuration, planned and supported capabilities include heart-rate monitoring, step and activity tracking, sleep tracking, trend summaries, medicine reminders, Care AI notifications, and manual emergency SOS. SpO₂ monitoring is offered only where supported by validated sensor hardware.',
  },
  {
    q: 'What is the TapCare Smart Health Ring?',
    a: 'The TapCare Smart Health Ring is a minimalist wearable concept focused on discreet comfort—designed to track heart-rate trends, sleep patterns, and daily activity, with Bluetooth app synchronization and Care AI summaries. Sensor availability is clearly labeled as supported versus planned hardware roadmap.',
  },
  {
    q: 'Can doctors view wearable health updates?',
    a: 'Only when the patient explicitly reviews and authorizes sharing. Doctors cannot browse private wearable readings or medical records automatically—every clinical view is governed by patient consent and role-based access rules.',
  },
  {
    q: 'How does emergency assistance work?',
    a: 'When a patient manually activates SOS or someone taps/scans their opt-in NFC/QR medical card, TapCare surfaces only the emergency details the patient authorized (name, blood group if verified, allergies, critical note, and emergency contact). Location sharing is permission-based, and TapCare does not guarantee automatic detection of every medical emergency.',
  },
  {
    q: 'Can family members receive medicine reminders?',
    a: 'Yes. Under Family & Emergency Care, patients can add authorized caregivers with granular permission controls to receive shared health updates, missed-dose reminders, or emergency notifications.',
  },
  {
    q: 'Is my medical information private?',
    a: 'Yes. Private records, prescriptions, reminders, and designs are restricted strictly to your authenticated Firebase user ID via enforced Firestore security rules. Public QR/NFC scans only display minimal emergency fields you explicitly turn on.',
  },
  {
    q: 'Can I connect multiple TapCare devices?',
    a: 'TapCare is architected to pair your physical Smart Medical NFC Card with both the Smart Health Watch and Smart Health Ring under a single TapCare ID, keeping your Care AI assistant and medical vault unified.',
  },
];

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function generateTapCareId(seed?: string): string {
  const clean = (seed || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `TC-${clean || rand || 'CARE'}-${suffix}`;
}

export function generateOrderNumber(): string {
  const num = String(Math.floor(100000 + Math.random() * 899999));
  return `TAP-2026-${num}`;
}

export function generateSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}
