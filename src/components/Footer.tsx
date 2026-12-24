import { TAPCARE_LOGO_LIGHT } from '../lib/constants';
import type { AppView } from '../lib/types';

interface FooterProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#08162E] text-white border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              aria-label="TapCare home"
              className="inline-flex items-center mb-4 cursor-pointer"
            >
              <img
                src={TAPCARE_LOGO_LIGHT}
                alt="TapCare"
                className="h-11 w-auto object-contain"
              />
            </button>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Your Health. One Tap Away. Connected NFC smart medical cards, privacy-first emergency QR profiles,
              secure digital health records, and role-based clinical portals built for modern Indian healthcare.
            </p>
            <p className="text-xs text-slate-400 mt-5">
              tapcareforyou.com · support@tapcareforyou.com · Privacy-first emergency access · AI summaries are informational only.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Ecosystem</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button type="button" onClick={() => onNavigate('landing')} className="hover:text-white cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('care-ai')} className="hover:text-white cursor-pointer">
                  Care AI Assistant
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('watch')} className="hover:text-white cursor-pointer">
                  Smart Health Watch
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('ring')} className="hover:text-white cursor-pointer">
                  Smart Health Ring
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('store')} className="hover:text-white cursor-pointer">
                  Smart Medical Cards
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('studio')} className="hover:text-white cursor-pointer">
                  3D Card Studio
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Portals</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button type="button" onClick={() => onNavigate('patient')} className="hover:text-white cursor-pointer">
                  Patient Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('doctor')} className="hover:text-white cursor-pointer">
                  Doctor Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('hospital')} className="hover:text-white cursor-pointer">
                  Hospital Console
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('landing', 'contact')}
                  className="hover:text-white cursor-pointer"
                >
                  Healthcare Partners
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} TapCare HealthTech. All rights reserved.</p>
          <p>Made for connected patient, doctor &amp; hospital care.</p>
        </div>
      </div>
    </footer>
  );
}
