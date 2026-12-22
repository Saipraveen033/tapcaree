import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { TAPCARE_LOGO_LIGHT } from '../lib/constants';
import { db } from '../lib/firebase';
import type { EmergencyProfile } from '../lib/types';

interface EmergencyPageProps {
  tapCareId: string;
  onBackHome: () => void;
}

export function EmergencyPage({ tapCareId, onBackHome }: EmergencyPageProps) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<EmergencyProfile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const cleanId = tapCareId.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
        if (!cleanId) {
          setError('Invalid TapCare ID.');
          setLoading(false);
          return;
        }
        const snap = await getDoc(doc(db, 'emergencyProfiles', cleanId));
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data() as EmergencyProfile;
          if (data.enabled) {
            setProfile(data);
          } else {
            setError('This card owner has disabled public emergency display.');
          }
        } else {
          setError('No public emergency profile has been published for this TapCare ID.');
        }
      } catch {
        if (!active) return;
        setError('Unable to access this emergency profile. It may be private or disabled by the patient.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [tapCareId]);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 flex flex-col items-center justify-center">
      <div className="max-w-lg w-full">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1746C8] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to TapCare
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="tapcare-blue-gradient px-6 py-5 text-white flex items-center justify-between gap-4">
            <div>
              <img src={TAPCARE_LOGO_LIGHT} alt="TapCare" className="h-8 w-auto object-contain mb-3" />
              <p className="text-xs font-medium text-blue-100">Emergency Identity View</p>
              <h1 className="font-display text-xl font-bold tracking-tight mt-0.5">{tapCareId}</h1>
            </div>
            <ShieldAlert className="w-7 h-7 text-white/90 shrink-0" />
          </div>

          <div className="p-6">
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500">Checking authorized emergency status...</div>
            ) : error ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm font-medium text-[#08162E]">{error}</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  TapCare protects patient privacy. Only information explicitly opted in by the card owner appears here.
                  Full medical history is never publicly accessible via QR or NFC.
                </p>
              </div>
            ) : profile ? (
              <div className="space-y-5">
                <div>
                  <p className="text-xs text-slate-500">Patient Name</p>
                  <p className="font-display text-2xl font-bold text-[#08162E]">{profile.displayName}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">Blood Group</p>
                    <p className="font-mono text-2xl font-bold text-red-600 mt-0.5">{profile.bloodGroup}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Emergency Contact</p>
                    <p className="text-sm font-semibold text-[#08162E] mt-1">
                      {profile.emergencyContactName || 'Primary Contact'}
                    </p>
                    {profile.emergencyContactPhone && (
                      <p className="font-mono text-xs text-slate-600 mt-0.5">{profile.emergencyContactPhone}</p>
                    )}
                  </div>
                </div>

                {profile.criticalNote && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-amber-900 mb-1">Shared Critical Note</p>
                    <p className="text-sm text-amber-900 leading-relaxed">{profile.criticalNote}</p>
                  </div>
                )}

                {profile.emergencyContactPhone && (
                  <a
                    href={`tel:${profile.emergencyContactPhone.replace(/[^0-9+]/g, '')}`}
                    className="w-full py-3 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    Call Emergency Contact
                  </a>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-[#1746C8] shrink-0 mt-0.5" />
                  <span>
                    Privacy safeguard active: private medical reports, prescriptions, and history are hidden and require
                    authenticated patient consent.
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
