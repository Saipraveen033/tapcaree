import { signInWithPopup } from 'firebase/auth';
import { ArrowLeft, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { TAPCARE_LOGO, TAPCARE_LOGO_LIGHT } from '../lib/constants';
import { auth, googleProvider } from '../lib/firebase';
import type { CardProduct, SubscriptionPlan, UserAccount } from '../lib/types';
import { AdminDashboard } from './AdminDashboard';

interface TapCareCrmProps {
  authReady: boolean;
  isAdmin: boolean;
  userAccount: UserAccount | null;
  products: CardProduct[];
  plans: SubscriptionPlan[];
  onRefreshCatalog: () => Promise<void>;
  onSignOut: () => void;
  onExitToSite: () => void;
}

export function TapCareCrm({
  authReady,
  isAdmin,
  userAccount,
  products,
  plans,
  onRefreshCatalog,
  onSignOut,
  onExitToSite,
}: TapCareCrmProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#08162E] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img src={TAPCARE_LOGO_LIGHT} alt="TapCare CRM" className="h-10 w-auto mx-auto object-contain" />
          <p className="text-sm text-slate-300">Loading TapCare CRM workspace...</p>
        </div>
      </div>
    );
  }

  if (!userAccount) {
    return (
      <div className="min-h-screen bg-[#08162E] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 shadow-2xl space-y-6">
          <div className="flex flex-col items-center text-center">
            <img src={TAPCARE_LOGO} alt="TapCare" className="h-11 w-auto object-contain mb-4" />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#1746C8] text-xs font-semibold mb-3">
              <Lock className="w-3.5 h-3.5" />
              Separate Staff CRM Portal
            </div>
            <h1 className="font-display text-2xl font-bold text-[#08162E]">TapCare CRM Sign In</h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Manage leads, enquiries, customer accounts, smart card orders, fulfillment tracking, and catalog pricing.
            </p>
          </div>

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Continue with Authorized Google Account'}
          </button>

          <button
            type="button"
            onClick={onExitToSite}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#08162E] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to TapCare Website
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#08162E] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 shadow-2xl text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#08162E]">CRM Access Restricted</h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Signed in as <strong>{userAccount.email}</strong>. This separate TapCare CRM workspace is restricted to
              authorized administrators only.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#08162E] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Switch Account / Sign Out
            </button>
            <button
              type="button"
              onClick={onExitToSite}
              className="w-full py-2 text-xs font-medium text-slate-600 hover:text-[#1746C8] cursor-pointer"
            >
              Go to Public TapCare Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminDashboard
      userAccount={userAccount}
      products={products}
      plans={plans}
      onRefreshCatalog={onRefreshCatalog}
      onSignOut={onSignOut}
      onExitToSite={onExitToSite}
    />
  );
}
