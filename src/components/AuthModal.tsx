import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Building2, ShieldCheck, Stethoscope, User, X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { TAPCARE_LOGO } from '../lib/constants';
import type { UserRole } from '../lib/types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSignedIn: (preferredRole: UserRole) => void;
}

export function AuthModal({ open, onClose, onSignedIn }: AuthModalProps) {
  const [role, setRole] = useState<UserRole>('patient');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
      onSignedIn(role);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  const roles: { id: UserRole; label: string; desc: string; icon: typeof User }[] = [
    { id: 'patient', label: 'Patient', desc: 'Smart card, health vault & AI report summaries', icon: User },
    { id: 'doctor', label: 'Doctor', desc: 'Patient records, prescriptions & appointments', icon: Stethoscope },
    { id: 'hospital', label: 'Hospital', desc: 'Departments, doctors, staff & analytics', icon: Building2 },
  ];

  return (
    <div className="tc-backdrop-enter fixed inset-0 z-50 bg-[#08162E]/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="tc-modal-enter bg-white w-full max-w-md rounded-2xl border border-slate-200 p-7 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <img src={TAPCARE_LOGO} alt="TapCare" className="h-11 w-auto object-contain mb-4" />
          <h2 className="font-display text-2xl font-bold text-[#08162E]">Sign in to TapCare</h2>
          <p className="text-sm text-slate-600 mt-1">
            Select your primary workspace role before continuing with Google Sign-In.
          </p>
        </div>

        <div className="space-y-2.5 mb-6">
          {roles.map((r) => {
            const Icon = r.icon;
            const active = role === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                  active ? 'border-[#2361F3] bg-blue-50/60' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${active ? 'text-[#2361F3]' : 'text-slate-500'}`} />
                <div>
                  <p className="text-sm font-semibold text-[#08162E]">{r.label}</p>
                  <p className="text-xs text-slate-600">{r.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">{error}</p>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full py-3 px-4 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Continue with Google'}
        </button>

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 justify-center">
          <ShieldCheck className="w-4 h-4 text-[#1746C8] shrink-0" />
          <span>Protected by Firebase Authentication &amp; role-based access rules</span>
        </div>
      </div>
    </div>
  );
}
