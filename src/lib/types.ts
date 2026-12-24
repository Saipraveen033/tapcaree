export type UserRole = 'patient' | 'doctor' | 'hospital';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type CardTier = 'standard' | 'plus' | 'premium';
export type CardFinish = 'matte' | 'satin' | 'brushed-metal';

export type OrderStatus =
  | 'Order Placed'
  | 'Payment Confirmed'
  | 'Personalization in Progress'
  | 'Manufacturing'
  | 'Quality Check'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'awaiting_payment' | 'paid' | 'failed' | 'refunded';

export type PlanAudience = 'patient' | 'doctor' | 'clinic' | 'hospital';

export type AppView =
  | 'landing'
  | 'care-ai'
  | 'watch'
  | 'ring'
  | 'store'
  | 'studio'
  | 'patient'
  | 'doctor'
  | 'hospital'
  | 'admin'
  | 'emergency';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  tapCareId: string;
  status: 'active' | 'inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PatientProfile {
  ownerId: string;
  fullName: string;
  tapCareId: string;
  dateOfBirth?: string;
  bloodGroup: BloodGroup;
  allergies?: string;
  chronicConditions?: string;
  emergencyNotes?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyProfile {
  ownerId: string;
  tapCareId: string;
  enabled: boolean;
  displayName: string;
  bloodGroup: BloodGroup;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  criticalNote?: string;
  updatedAt?: unknown;
}

export interface MedicalRecord {
  id?: string;
  ownerId: string;
  title: string;
  category: 'Lab Report' | 'Imaging' | 'Prescription' | 'Discharge Summary' | 'Vaccination' | 'Other';
  recordDate: string;
  notes?: string;
  fileName?: string;
  fileMime?: string;
  fileSize?: number;
  aiSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Prescription {
  id?: string;
  ownerId: string;
  doctorName: string;
  medication: string;
  dosage: string;
  frequency: string;
  duration?: string;
  notes?: string;
  status: 'active' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reminder {
  id?: string;
  ownerId: string;
  medicineName: string;
  dosage?: string;
  timeLabel: string;
  frequency?: string;
  takenToday: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id?: string;
  ownerId: string;
  patientName: string;
  doctorName: string;
  department: string;
  date: string;
  timeSlot: string;
  reason?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyProfile {
  id?: string;
  ownerId: string;
  fullName: string;
  relation: string;
  bloodGroup: BloodGroup;
  tapCareId: string;
  emergencyPhone?: string;
  createdAt?: unknown;
}

export interface CardDesign {
  id?: string;
  ownerId: string;
  templateId: string;
  cardTier: CardTier;
  primaryColor: string;
  accentColor?: string;
  finish: CardFinish;
  patientName: string;
  tapCareId: string;
  bloodGroup: string;
  emergencyContact?: string;
  photoDataUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CardProduct {
  id: string;
  slug: CardTier;
  name: string;
  priceInr: number;
  description: string;
  features: string[];
  nfcEnabled: boolean;
  qrEnabled: boolean;
  material: string;
  dispatchEstimate: string;
  imageUrl?: string;
  stock: number;
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  tier: CardTier;
  unitPriceInr: number;
  quantity: number;
  imageUrl?: string;
  customization?: {
    templateId: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
    patientName: string;
    tapCareId: string;
    bloodGroup: string;
    emergencyContact: string;
  };
}

export interface CardOrder {
  id?: string;
  orderNumber: string;
  ownerId: string;
  customerName: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  itemsSummary: string;
  quantity: number;
  subtotalInr?: number;
  discountCode?: string;
  discountInr?: number;
  totalInr: number;
  personalizationSummary?: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  cashfreeOrderId?: string;
  trackingId?: string;
  courierName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionPlan {
  id: string;
  audience: PlanAudience;
  name: string;
  priceInr: number;
  billingLabel: string;
  description: string;
  features: string[];
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface UserSubscription {
  id?: string;
  ownerId: string;
  planId: string;
  planName: string;
  audience: PlanAudience;
  priceInr: number;
  billingLabel?: string;
  status: 'active' | 'awaiting_payment' | 'cancelled';
  renewalDate: string;
  invoiceNumber: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactEnquiry {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  type: 'general' | 'doctor_partner' | 'hospital_partner' | 'support';
  organization?: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface AppNotification {
  id?: string;
  ownerId: string;
  title: string;
  message: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLog {
  id?: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export type PaymentTransactionStatus =
  | 'ACTIVE'
  | 'PAID'
  | 'FAILED'
  | 'USER_DROPPED'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'REFUND_PENDING';

export interface PaymentTransaction {
  order_id: string;
  cf_order_id?: string | null;
  cf_payment_id?: string | null;
  amount_inr: number;
  currency: string;
  status: PaymentTransactionStatus;
  environment: 'TEST' | 'PRODUCTION';
  payment_method?: string | null;
  payment_group?: string | null;
  bank_reference?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  last_event_type?: string | null;
  failure_reason?: string | null;
  webhook_verified: boolean;
  refund_id?: string | null;
  cf_refund_id?: string | null;
  refund_amount?: number | null;
  refund_status?: string | null;
  refund_note?: string | null;
  payment_time?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServerConfigStatus {
  cashfreeConfigured: boolean;
  cashfreeTestMode: boolean;
  cashfreeEnv: 'sandbox' | 'production';
  cashfreeEnvLabel?: 'TEST' | 'PRODUCTION';
  cashfreeWebhookConfigured: boolean;
  supabaseConfigured?: boolean;
  geminiConfigured: boolean;
  notificationWebhookConfigured: boolean;
  mode: string;
}

export interface AiReportExplanation {
  summary: string;
  keyFindings: string[];
  questionsForDoctor: string[];
  termsExplained: { term: string; meaning: string }[];
  disclaimer: string;
}
