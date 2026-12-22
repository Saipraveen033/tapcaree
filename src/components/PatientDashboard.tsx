import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  LogOut,
  Pill,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import {
  BLOOD_GROUPS,
  ORDER_STATUS_SEQUENCE,
  formatInr,
  generateSafeDocId,
  generateTapCareId,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AiReportExplanation,
  AppNotification,
  Appointment,
  BloodGroup,
  CardDesign,
  CardOrder,
  EmergencyProfile,
  FamilyProfile,
  MedicalRecord,
  PatientProfile,
  Prescription,
  Reminder,
  UserAccount,
  UserSubscription,
} from '../lib/types';
import { clampStr, formatDateSafe } from '../lib/validation';

interface PatientDashboardProps {
  userAccount: UserAccount;
  onSignOut: () => void;
  onOpenStudio: () => void;
  onOpenEmergency: (tapCareId: string) => void;
}

type TabId =
  | 'overview'
  | 'profile'
  | 'records'
  | 'ai'
  | 'prescriptions'
  | 'reminders'
  | 'appointments'
  | 'family'
  | 'cards'
  | 'orders'
  | 'notifications';

export function PatientDashboard({
  userAccount,
  onSignOut,
  onOpenStudio,
  onOpenEmergency,
}: PatientDashboardProps) {
  const [tab, setTab] = useState<TabId>('overview');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // State
  const [profile, setProfile] = useState<PatientProfile>({
    ownerId: userAccount.uid,
    fullName: userAccount.displayName,
    tapCareId: userAccount.tapCareId,
    bloodGroup: 'O+',
    dateOfBirth: '',
    allergies: '',
    chronicConditions: '',
    emergencyNotes: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
  });
  const [emergencyEnabled, setEmergencyEnabled] = useState(false);

  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [family, setFamily] = useState<FamilyProfile[]>([]);
  const [designs, setDesigns] = useState<CardDesign[]>([]);
  const [orders, setOrders] = useState<CardOrder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);

  // New record form
  const [recTitle, setRecTitle] = useState('');
  const [recCat, setRecCat] = useState<MedicalRecord['category']>('Lab Report');
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [recNotes, setRecNotes] = useState('');
  const [recFileName, setRecFileName] = useState('');
  const [recFileMime, setRecFileMime] = useState('');
  const [recFileSize, setRecFileSize] = useState(0);
  const [recFileBase64, setRecFileBase64] = useState('');

  // AI Explainer state
  const [aiTitle, setAiTitle] = useState('');
  const [aiCategory, setAiCategory] = useState<string>('Lab Report');
  const [aiText, setAiText] = useState('');
  const [aiFileMime, setAiFileMime] = useState('');
  const [aiFileBase64, setAiFileBase64] = useState('');
  const [aiFileName, setAiFileName] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiReportExplanation | null>(null);

  // Quick add forms
  const [remName, setRemName] = useState('');
  const [remDose, setRemDose] = useState('');
  const [remTime, setRemTime] = useState('08:00 AM');
  const [apptDoctor, setApptDoctor] = useState('');
  const [apptDept, setApptDept] = useState('General Medicine');
  const [apptDate, setApptDate] = useState(new Date().toISOString().slice(0, 10));
  const [apptSlot, setApptSlot] = useState('10:30 AM');
  const [famName, setFamName] = useState('');
  const [famRel, setFamRel] = useState('Spouse');
  const [famBlood, setFamBlood] = useState<BloodGroup>('O+');
  const [famPhone, setFamPhone] = useState('');

  const uid = userAccount.uid;

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [
          profSnap,
          emSnap,
          recSnap,
          rxSnap,
          remSnap,
          apptSnap,
          famSnap,
          desSnap,
          ordSnap,
          notSnap,
          subSnap,
        ] = await Promise.all([
          getDoc(doc(db, 'patientProfiles', uid)),
          getDoc(doc(db, 'emergencyProfiles', userAccount.tapCareId)),
          getDocs(query(collection(db, 'medicalRecords'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'prescriptions'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'reminders'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'appointments'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'familyProfiles'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'cardDesigns'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'orders'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'notifications'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'subscriptions'), where('ownerId', '==', uid), limit(10))),
        ]);

        if (!active) return;
        if (profSnap.exists()) setProfile(profSnap.data() as PatientProfile);
        if (emSnap.exists()) setEmergencyEnabled(Boolean((emSnap.data() as EmergencyProfile).enabled));

        setRecords(recSnap.docs.map((d) => ({ id: d.id, ...(d.data() as MedicalRecord) })));
        setPrescriptions(rxSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Prescription) })));
        setReminders(remSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Reminder) })));
        setAppointments(apptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) })));
        setFamily(famSnap.docs.map((d) => ({ id: d.id, ...(d.data() as FamilyProfile) })));
        setDesigns(desSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CardDesign) })));
        setOrders(ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CardOrder) })));
        setNotifications(notSnap.docs.map((d) => ({ id: d.id, ...(d.data() as AppNotification) })));
        setSubscriptions(subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as UserSubscription) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'patient_dashboard');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [uid, userAccount.tapCareId]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const ref = doc(db, 'patientProfiles', uid);
      const exists = (await getDoc(ref)).exists();
      const base = {
        ownerId: uid,
        fullName: clampStr(profile.fullName, 120) || userAccount.displayName,
        tapCareId: userAccount.tapCareId,
        dateOfBirth: clampStr(profile.dateOfBirth || '', 32),
        bloodGroup: profile.bloodGroup,
        allergies: clampStr(profile.allergies || '', 500),
        chronicConditions: clampStr(profile.chronicConditions || '', 500),
        emergencyNotes: clampStr(profile.emergencyNotes || '', 500),
        emergencyContactName: clampStr(profile.emergencyContactName || '', 120),
        emergencyContactPhone: clampStr(profile.emergencyContactPhone || '', 24),
        emergencyContactRelation: clampStr(profile.emergencyContactRelation || '', 60),
        updatedAt: serverTimestamp(),
      };
      if (!exists) {
        await setDoc(ref, { ...base, createdAt: serverTimestamp() });
      } else {
        const { ownerId: _o, tapCareId: _t, ...updateFields } = base;
        await updateDoc(ref, updateFields);
      }

      // Sync minimal opt-in EmergencyProfile
      const emRef = doc(db, 'emergencyProfiles', userAccount.tapCareId);
      const emExists = (await getDoc(emRef)).exists();
      const emPayload = {
        ownerId: uid,
        tapCareId: userAccount.tapCareId,
        enabled: emergencyEnabled,
        displayName: base.fullName,
        bloodGroup: base.bloodGroup,
        emergencyContactName: base.emergencyContactName,
        emergencyContactPhone: base.emergencyContactPhone,
        criticalNote: emergencyEnabled ? clampStr(base.emergencyNotes, 280) : '',
        updatedAt: serverTimestamp(),
      };
      if (!emExists) {
        await setDoc(emRef, emPayload);
      } else {
        const { ownerId: _eo, tapCareId: _et, ...emUpdate } = emPayload;
        await updateDoc(emRef, emUpdate);
      }

      showNotice('Medical profile and QR emergency privacy settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'patientProfiles');
    }
  };

  const readFileAsBase64 = (file: File, onLoaded: (base64: string, mime: string, name: string, size: number) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const idx = reader.result.indexOf(',');
        const b64 = idx >= 0 ? reader.result.slice(idx + 1) : reader.result;
        onLoaded(b64, file.type || 'application/octet-stream', file.name, file.size);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clampStr(recTitle, 160)) return;
    try {
      const id = generateSafeDocId('rec');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        title: clampStr(recTitle, 160),
        category: recCat,
        recordDate: clampStr(recDate, 32),
        notes: clampStr(recNotes, 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (recFileName) {
        payload.fileName = clampStr(recFileName, 200);
        payload.fileMime = clampStr(recFileMime, 100);
        payload.fileSize = recFileSize;
      }
      await setDoc(doc(db, 'medicalRecords', id), payload);
      setRecords((prev) => [
        { id, ...(payload as unknown as MedicalRecord), createdAt: new Date().toISOString() },
        ...prev,
      ]);
      setRecTitle('');
      setRecNotes('');
      setRecFileName('');
      setRecFileMime('');
      setRecFileSize(0);
      setRecFileBase64('');
      showNotice('Medical record metadata saved securely to your vault.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'medicalRecords');
    }
  };

  const handleExplainReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError('');
    setAiResult(null);
    if (!aiTitle.trim()) return setAiError('Please enter a report title.');
    if (!aiText.trim() && !aiFileBase64) {
      return setAiError('Paste report text or attach an image/PDF report to analyze.');
    }
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/explain-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: clampStr(aiTitle, 160),
          category: aiCategory,
          reportText: aiText.trim() || undefined,
          fileMime: aiFileMime || undefined,
          fileBase64: aiFileBase64 || undefined,
        }),
      });
      const data = (await res.json()) as { explanation?: AiReportExplanation; error?: string };
      if (!res.ok || !data.explanation) {
        setAiError(data.error || 'Could not analyze this report.');
        return;
      }
      setAiResult(data.explanation);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling AI explainer.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remName.trim()) return;
    try {
      const id = generateSafeDocId('rem');
      const item = {
        ownerId: uid,
        medicineName: clampStr(remName, 120),
        dosage: clampStr(remDose, 80),
        timeLabel: clampStr(remTime, 40),
        frequency: 'Daily',
        takenToday: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'reminders', id), item);
      setReminders((prev) => [{ id, ...item, createdAt: new Date().toISOString() }, ...prev]);
      setRemName('');
      setRemDose('');
      showNotice('Reminder added.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reminders');
    }
  };

  const toggleReminder = async (rem: Reminder) => {
    if (!rem.id) return;
    try {
      await updateDoc(doc(db, 'reminders', rem.id), {
        takenToday: !rem.takenToday,
        updatedAt: serverTimestamp(),
      });
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? { ...r, takenToday: !r.takenToday } : r)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reminders/${rem.id}`);
    }
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptDoctor.trim()) return;
    try {
      const id = generateSafeDocId('appt');
      const item = {
        ownerId: uid,
        patientName: profile.fullName || userAccount.displayName,
        doctorName: clampStr(apptDoctor, 120),
        department: clampStr(apptDept, 100),
        date: clampStr(apptDate, 32),
        timeSlot: clampStr(apptSlot, 32),
        reason: 'Consultation',
        status: 'scheduled' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'appointments', id), item);
      setAppointments((prev) => [{ id, ...item, createdAt: new Date().toISOString() }, ...prev]);
      setApptDoctor('');
      showNotice('Appointment scheduled.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'appointments');
    }
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!famName.trim()) return;
    try {
      const id = generateSafeDocId('fam');
      const item = {
        ownerId: uid,
        fullName: clampStr(famName, 120),
        relation: clampStr(famRel, 60),
        bloodGroup: famBlood,
        tapCareId: generateTapCareId(famName),
        emergencyPhone: clampStr(famPhone, 24),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'familyProfiles', id), item);
      setFamily((prev) => [{ id, ...item, createdAt: new Date().toISOString() }, ...prev]);
      setFamName('');
      setFamPhone('');
      showNotice('Family profile added.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'familyProfiles');
    }
  };

  const navItems: { id: TabId; label: string; icon: typeof User }[] = [
    { id: 'overview', label: 'Overview', icon: User },
    { id: 'profile', label: 'Medical Profile', icon: ShieldAlert },
    { id: 'records', label: 'Health Vault', icon: FileText },
    { id: 'ai', label: 'AI Report Helper', icon: Sparkles },
    { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
    { id: 'reminders', label: 'Reminders', icon: CheckCircle2 },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'family', label: 'Family Profiles', icon: Users },
    { id: 'cards', label: 'Saved Cards', icon: CreditCard },
    { id: 'orders', label: 'Order Tracking', icon: CreditCard },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col">
        <div className="px-3 pb-4 mb-3 border-b border-slate-100">
          <p className="text-xs font-medium text-[#1746C8]">Patient Portal</p>
          <p className="font-display text-base font-bold text-[#08162E] truncate mt-0.5">{profile.fullName || userAccount.displayName}</p>
          <p className="font-mono text-xs text-slate-500 mt-0.5">{userAccount.tapCareId}</p>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'bg-blue-50 text-[#1746C8]' : 'text-slate-600 hover:bg-slate-50 hover:text-[#08162E]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-4 hidden lg:flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 hover:text-red-600 rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full">
        {feedback && (
          <div className="mb-5 px-4 py-2.5 bg-blue-50 border border-[#6990ED]/40 text-sm text-[#1746C8] rounded-lg">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading your health workspace...</div>
        ) : tab === 'overview' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#08162E]">Welcome back, {profile.fullName || userAccount.displayName}</h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  TapCare ID <span className="font-mono">{userAccount.tapCareId}</span> · Blood group{' '}
                  <span className="font-semibold text-[#08162E]">{profile.bloodGroup}</span>
                </p>
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenEmergency(userAccount.tapCareId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#08162E] bg-white border border-slate-300 hover:border-[#2361F3] rounded-lg cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview QR Emergency Page
                </button>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg cursor-pointer"
                >
                  Customize Card
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Medical Reports', val: records.length },
                { label: 'Active Reminders', val: reminders.length },
                { label: 'Appointments', val: appointments.length },
                { label: 'Card Orders', val: orders.length },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{stat.label}</p>
                  <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-1">{stat.val}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-base font-bold text-[#08162E] mb-3">Emergency Access Status</h2>
                <p className="text-sm text-slate-600 mb-3">
                  Public QR/NFC display is currently{' '}
                  <strong className={emergencyEnabled ? 'text-emerald-700' : 'text-slate-800'}>
                    {emergencyEnabled ? 'Enabled (minimal opt-in info)' : 'Disabled (private)'}
                  </strong>
                  .
                </p>
                <p className="text-xs text-slate-500">
                  Emergency Contact: {profile.emergencyContactName || 'Not set'} · {profile.emergencyContactPhone || '—'}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="mt-4 text-xs font-semibold text-[#1746C8] hover:underline cursor-pointer"
                >
                  Manage Emergency Settings
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-base font-bold text-[#08162E] mb-3">Current Plan</h2>
                {subscriptions.length > 0 ? (
                  <div>
                    <p className="text-sm font-semibold text-[#08162E]">
                      {subscriptions[0].planName} ({formatInr(subscriptions[0].priceInr)} {subscriptions[0].billingLabel})
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Status: {subscriptions[0].status} · Renewal: {subscriptions[0].renewalDate}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">FREE plan (₹0 forever) — upgrade anytime from the Pricing section.</p>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-3xl space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#08162E]">Digital Medical Profile &amp; QR Privacy</h2>
              <p className="text-sm text-slate-600 mt-1">
                Control private medical details and choose what appears when someone taps your physical TapCare card.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
                <select
                  value={profile.bloodGroup}
                  onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value as BloodGroup })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={profile.dateOfBirth || ''}
                  onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact Name</label>
                <input
                  type="text"
                  value={profile.emergencyContactName || ''}
                  onChange={(e) => setProfile({ ...profile, emergencyContactName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact Phone</label>
                <input
                  type="tel"
                  value={profile.emergencyContactPhone || ''}
                  onChange={(e) => setProfile({ ...profile, emergencyContactPhone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Relation</label>
                <input
                  type="text"
                  value={profile.emergencyContactRelation || ''}
                  onChange={(e) => setProfile({ ...profile, emergencyContactRelation: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Allergies (Private Vault)</label>
              <input
                type="text"
                value={profile.allergies || ''}
                onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Critical Emergency Note (Shown only if enabled below)</label>
              <textarea
                rows={3}
                value={profile.emergencyNotes || ''}
                onChange={(e) => setProfile({ ...profile, emergencyNotes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={emergencyEnabled}
                onChange={(e) => setEmergencyEnabled(e.target.checked)}
                className="mt-1"
              />
              <span className="text-sm text-[#08162E]">
                <strong>Publish minimal emergency card via QR/NFC link</strong>
                <span className="block text-xs text-slate-600 mt-0.5">
                  When enabled, scanning /?emergency={userAccount.tapCareId} displays only your name, blood group,
                  emergency contact, and critical note. Full records stay private.
                </span>
              </span>
            </label>

            <button
              type="submit"
              className="px-6 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Save Profile &amp; Privacy Settings
            </button>
          </form>
        ) : tab === 'records' ? (
          <div className="space-y-6">
            <form onSubmit={handleAddRecord} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#08162E]">Add Medical Report or Prescription</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Report title (e.g. Complete Blood Count)"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <select
                  value={recCat}
                  onChange={(e) => setRecCat(e.target.value as MedicalRecord['category'])}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {['Lab Report', 'Imaging', 'Prescription', 'Discharge Summary', 'Vaccination', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={recDate}
                  onChange={(e) => setRecDate(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Notes or key values from the report"
                value={recNotes}
                onChange={(e) => setRecNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#08162E] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {recFileName || 'Attach PDF / Image metadata'}
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      readFileAsBase64(f, (b64, mime, name, size) => {
                        setRecFileBase64(b64);
                        setRecFileMime(mime);
                        setRecFileName(name);
                        setRecFileSize(size);
                      });
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  {recFileBase64 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAiTitle(recTitle || recFileName);
                        setAiCategory(recCat);
                        setAiText(recNotes);
                        setAiFileMime(recFileMime);
                        setAiFileBase64(recFileBase64);
                        setAiFileName(recFileName);
                        setTab('ai');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-[#1746C8] bg-blue-50 rounded-lg cursor-pointer"
                    >
                      Send to AI Explainer
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg cursor-pointer"
                  >
                    Save Record
                  </button>
                </div>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-[#08162E]">Your Document Vault ({records.length})</h3>
              </div>
              {records.length === 0 ? (
                <p className="p-8 text-sm text-slate-500 text-center">No medical records yet. Add your first lab report or prescription above.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {records.map((r) => (
                    <div key={r.id} className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#08162E] truncate">{r.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {r.category} · {r.recordDate} {r.fileName ? `· ${r.fileName}` : ''}
                        </p>
                        {r.notes && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{r.notes}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!r.id) return;
                          await deleteDoc(doc(db, 'medicalRecords', r.id));
                          setRecords((prev) => prev.filter((x) => x.id !== r.id));
                        }}
                        className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : tab === 'ai' ? (
          <div className="space-y-6 max-w-4xl">
            <form onSubmit={handleExplainReport} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#08162E]">AI Medical Report Understanding</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Receive a calm, plain-language summary of lab reports, prescriptions, or imaging notes. Informational
                  only—never replaces licensed medical diagnosis.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Report title (e.g. Lipid Profile)"
                  value={aiTitle}
                  onChange={(e) => setAiTitle(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <select
                  value={aiCategory}
                  onChange={(e) => setAiCategory(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option>Lab Report</option>
                  <option>Imaging</option>
                  <option>Prescription</option>
                  <option>Discharge Summary</option>
                </select>
              </div>
              <textarea
                rows={5}
                placeholder="Paste report values or text here (or attach an image/PDF below)..."
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#08162E] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {aiFileName || 'Attach Image / PDF Report'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      readFileAsBase64(f, (b64, mime, name) => {
                        setAiFileBase64(b64);
                        setAiFileMime(mime);
                        setAiFileName(name);
                      });
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {aiLoading ? 'Analyzing Report...' : 'Explain Report'}
                </button>
              </div>
              {aiError && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{aiError}</p>}
            </form>

            {aiResult && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#08162E] mb-2">Plain-Language Summary</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{aiResult.summary}</p>
                </div>

                {aiResult.keyFindings.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-[#08162E] mb-2">Key Observations in Document</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {aiResult.keyFindings.map((f) => <li key={f}>{f}</li>)}
                    </ul>
                  </div>
                )}

                {aiResult.termsExplained.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-[#08162E] mb-2">Terms Explained</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {aiResult.termsExplained.map((t) => (
                        <div key={t.term} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <p className="text-xs font-semibold text-[#1746C8]">{t.term}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{t.meaning}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {aiResult.questionsForDoctor.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-[#08162E] mb-2">Questions to Ask Your Doctor</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {aiResult.questionsForDoctor.map((q) => <li key={q}>{q}</li>)}
                    </ul>
                  </div>
                )}

                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  {aiResult.disclaimer}
                </p>
              </div>
            )}
          </div>
        ) : tab === 'prescriptions' ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[#08162E] mb-4">Prescriptions ({prescriptions.length})</h2>
            {prescriptions.length === 0 ? (
              <p className="text-sm text-slate-500">Prescriptions issued by authorized doctors will appear here.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {prescriptions.map((rx) => (
                  <div key={rx.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#08162E]">{rx.medication} — {rx.dosage}</p>
                      <p className="text-xs text-slate-500">{rx.frequency} · {rx.doctorName} · {rx.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : tab === 'reminders' ? (
          <div className="space-y-5 max-w-3xl">
            <form onSubmit={handleAddReminder} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap gap-3">
              <input
                type="text"
                required
                placeholder="Medicine name"
                value={remName}
                onChange={(e) => setRemName(e.target.value)}
                className="flex-1 min-w-[160px] px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                placeholder="Dosage"
                value={remDose}
                onChange={(e) => setRemDose(e.target.value)}
                className="w-28 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="w-28 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2361F3] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {reminders.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 text-center">No medicine reminders yet.</p>
              ) : (
                reminders.map((r) => (
                  <div key={r.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className={`text-sm font-semibold ${r.takenToday ? 'line-through text-slate-400' : 'text-[#08162E]'}`}>
                        {r.medicineName} {r.dosage ? `· ${r.dosage}` : ''}
                      </p>
                      <p className="text-xs text-slate-500">{r.timeLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleReminder(r)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                        r.takenToday ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-[#1746C8]'
                      }`}
                    >
                      {r.takenToday ? 'Taken' : 'Mark Taken'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === 'appointments' ? (
          <div className="space-y-5 max-w-4xl">
            <form onSubmit={handleAddAppointment} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Doctor name"
                value={apptDoctor}
                onChange={(e) => setApptDoctor(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                placeholder="Department"
                value={apptDept}
                onChange={(e) => setApptDept(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="date"
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#2361F3] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Book Slot ({apptSlot})
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {appointments.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 text-center">No upcoming appointments.</p>
              ) : (
                appointments.map((a) => (
                  <div key={a.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#08162E]">{a.doctorName} · {a.department}</p>
                      <p className="text-xs text-slate-500">{a.date} · {a.timeSlot} · {a.status}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === 'family' ? (
          <div className="space-y-5 max-w-4xl">
            <form onSubmit={handleAddFamily} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Full name"
                value={famName}
                onChange={(e) => setFamName(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                placeholder="Relation"
                value={famRel}
                onChange={(e) => setFamRel(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={famBlood}
                onChange={(e) => setFamBlood(e.target.value as BloodGroup)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
              </select>
              <button
                type="submit"
                className="px-4 py-2 bg-[#2361F3] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Add Member
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {family.map((f) => (
                <div key={f.id} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="font-display text-base font-bold text-[#08162E]">{f.fullName}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {f.relation} · Blood {f.bloodGroup} · <span className="font-mono">{f.tapCareId}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'cards' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {designs.length === 0 ? (
              <div className="sm:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center">
                <p className="text-sm text-slate-600 mb-4">You haven&apos;t saved any 3D card designs yet.</p>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="px-5 py-2.5 bg-[#2361F3] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Open 3D Card Studio
                </button>
              </div>
            ) : (
              designs.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl p-6 text-white"
                  style={{ background: `linear-gradient(135deg, ${d.primaryColor}, ${d.accentColor || '#3772FF'})` }}
                >
                  <p className="text-xs text-white/75 uppercase">{d.cardTier} · {d.finish}</p>
                  <p className="font-display text-xl font-bold mt-2">{d.patientName}</p>
                  <p className="font-mono text-xs text-white/85 mt-1">{d.tapCareId} · Blood {d.bloodGroup}</p>
                </div>
              ))
            )}
          </div>
        ) : tab === 'orders' ? (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-bold text-[#08162E]">Order Tracking Timeline</h2>
            {orders.length === 0 ? (
              <p className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500 text-center">
                No card orders placed yet.
              </p>
            ) : (
              orders.map((ord) => {
                const currentIdx = ORDER_STATUS_SEQUENCE.indexOf(ord.orderStatus);
                return (
                  <div key={ord.id} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#1746C8]">{ord.orderNumber}</p>
                        <p className="text-sm text-[#08162E] font-medium mt-0.5">{ord.itemsSummary}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-bold text-[#08162E] tabular-nums">{formatInr(ord.totalInr)}</p>
                        <p className="text-xs text-slate-500">{ord.paymentStatus} · {ord.orderStatus}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2">
                      {ORDER_STATUS_SEQUENCE.map((stage, idx) => {
                        const done = currentIdx >= idx && ord.orderStatus !== 'Cancelled';
                        return (
                          <div key={stage} className="space-y-1.5">
                            <div className={`h-1.5 rounded-full ${done ? 'bg-[#2361F3]' : 'bg-slate-200'}`} />
                            <p className={`text-[11px] leading-tight ${done ? 'font-semibold text-[#08162E]' : 'text-slate-400'}`}>
                              {stage}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                      Ship to: {ord.address}, {ord.city}, {ord.state} – {ord.pinCode}
                      {ord.trackingId ? ` · Tracking: ${ord.courierName || 'Courier'} (${ord.trackingId})` : ''}
                      {' · '}Ordered {formatDateSafe(ord.createdAt)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 max-w-3xl">
            <div className="px-6 py-4">
              <h2 className="font-display text-lg font-bold text-[#08162E]">Notifications</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="px-6 py-4">
                  <p className="text-sm font-semibold text-[#08162E]">{n.title}</p>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{n.channel} · {formatDateSafe(n.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
