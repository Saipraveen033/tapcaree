import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Calendar, FileSearch, LogOut, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import type { EmergencyProfile, UserAccount } from '../lib/types';

interface DoctorDashboardProps {
  userAccount: UserAccount;
  onSignOut: () => void;
  onViewPricing: () => void;
}

const SAMPLE_ACTIVITY = [
  { month: 'Jul', consults: 42 },
  { month: 'Aug', consults: 58 },
  { month: 'Sep', consults: 64 },
  { month: 'Oct', consults: 71 },
  { month: 'Nov', consults: 89 },
  { month: 'Dec', consults: 96 },
];

export function DoctorDashboard({ userAccount, onSignOut, onViewPricing }: DoctorDashboardProps) {
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<EmergencyProfile | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [searching, setSearching] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    const clean = lookupId.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
    if (!clean) return;
    setSearching(true);
    try {
      const snap = await getDoc(doc(db, 'emergencyProfiles', clean));
      if (!snap.exists()) {
        setLookupError('No published emergency identity found for this TapCare ID.');
        return;
      }
      const data = snap.data() as EmergencyProfile;
      if (!data.enabled) {
        setLookupError('Patient has disabled public emergency sharing. Request explicit consent from the patient.');
        return;
      }
      setLookupResult(data);
    } catch {
      setLookupError('Record lookup denied: patient consent is required to access private health history.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1746C8] flex items-center justify-center">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#1746C8]">Doctor Portal</p>
              <h1 className="font-display text-2xl font-bold text-[#08162E]">Dr. {userAccount.displayName}</h1>
              <p className="text-xs font-mono text-slate-500">{userAccount.tapCareId} · Consent-gated clinical access</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onViewPricing}
              className="px-4 py-2 text-xs font-semibold text-[#1746C8] bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
            >
              Manage Plan
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:text-red-600 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Patients', value: '148', icon: Users },
            { label: "Today's Appointments", value: '12', icon: Calendar },
            { label: 'Pending Consents', value: '4', icon: ShieldCheck },
            { label: 'Monthly Consults', value: '96', icon: FileSearch },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <Icon className="w-4 h-4 text-[#2361F3]" />
                </div>
                <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-2">{kpi.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#08162E]">Consent-Gated Patient Lookup</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Enter a patient&apos;s TapCare ID to inspect their opted-in emergency identity. Private medical records
              remain protected behind explicit authorization.
            </p>
            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. TC-CARE-2026"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                className="flex-1 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                disabled={searching}
                className="px-4 py-2 bg-[#2361F3] hover:bg-[#1746C8] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {searching ? 'Checking...' : 'Lookup'}
              </button>
            </form>
            {lookupError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">{lookupError}</p>
            )}
            {lookupResult && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-sm">
                <p className="font-bold text-[#08162E]">{lookupResult.displayName}</p>
                <p className="text-xs text-slate-600">
                  Blood Group: <strong className="text-red-600">{lookupResult.bloodGroup}</strong> · ID: {lookupResult.tapCareId}
                </p>
                <p className="text-xs text-slate-600">
                  Emergency Contact: {lookupResult.emergencyContactName || '—'} ({lookupResult.emergencyContactPhone || '—'})
                </p>
                {lookupResult.criticalNote && (
                  <p className="text-xs text-amber-900 mt-2">Note: {lookupResult.criticalNote}</p>
                )}
              </div>
            )}
            <p className="text-[11px] text-slate-400">
              Preview metrics above represent sample clinical activity in development mode.
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[#08162E] mb-4">Monthly Consultation Activity</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SAMPLE_ACTIVITY}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="consults" fill="#2361F3" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
