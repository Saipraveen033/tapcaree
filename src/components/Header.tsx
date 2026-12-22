import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { TAPCARE_LOGO } from '../lib/constants';
import type { AppView, UserAccount } from '../lib/types';

interface HeaderProps {
  currentView: AppView;
  userAccount: UserAccount | null;
  isAdmin: boolean;
  cartCount: number;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
}

export function Header({
  currentView,
  userAccount,
  isAdmin,
  cartCount,
  onNavigate,
  onOpenAuth,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks: { label: string; view: AppView; sectionId?: string }[] = [
    { label: 'Care AI', view: 'care-ai' },
    { label: 'Smart Watch', view: 'watch' },
    { label: 'Smart Ring', view: 'ring' },
    { label: 'Smart Card', view: 'store' },
    { label: 'How It Works', view: 'landing', sectionId: 'how-it-works' },
    { label: 'About', view: 'landing', sectionId: 'about' },
  ];

  const handleLink = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  const dashboardView: AppView = isAdmin
    ? 'admin'
    : userAccount?.role === 'doctor'
      ? 'doctor'
      : userAccount?.role === 'hospital'
        ? 'hospital'
        : 'patient';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[76px] flex items-center justify-between gap-6">
        {/* Zone 1: Brand Logo */}
        <button
          type="button"
          onClick={() => handleLink('landing')}
          aria-label="TapCare home"
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2361F3] rounded-md"
        >
          <img
            src={TAPCARE_LOGO}
            alt="TapCare"
            className="h-10 sm:h-12 w-auto object-contain"
          />
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
          {navLinks.map((item) => {
            const active = !item.sectionId && currentView === item.view;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLink(item.view, item.sectionId)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#1746C8] border-[#2361F3]'
                    : 'border-transparent hover:text-[#08162E] hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {userAccount && (
            <button
              type="button"
              onClick={() => handleLink(dashboardView)}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentView === dashboardView
                  ? 'text-[#1746C8] border-[#2361F3]'
                  : 'border-transparent hover:text-[#08162E] hover:border-slate-300'
              }`}
            >
              Dashboard
            </button>
          )}
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Open shopping cart"
            className="relative p-2 text-slate-700 hover:text-[#1746C8] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2361F3] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {userAccount ? (
            <button
              type="button"
              onClick={() => handleLink(dashboardView)}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAdmin ? 'Admin Console' : 'My Portal'}
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-sm font-medium text-slate-700 hover:text-[#1746C8] px-3 py-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleLink('store')}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Your Card
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navLinks.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleLink(item.view, item.sectionId)}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleLink('landing', 'contact')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            Contact
          </button>
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            {userAccount ? (
              <button
                type="button"
                onClick={() => handleLink(dashboardView)}
                className="w-full py-2.5 text-sm font-medium text-white bg-[#2361F3] rounded-lg cursor-pointer"
              >
                {isAdmin ? 'Open Admin Console' : 'Open Dashboard'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full py-2.5 text-sm font-medium text-[#08162E] border border-slate-200 rounded-lg cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('store')}
                  className="w-full py-2.5 text-sm font-medium text-white bg-[#2361F3] rounded-lg cursor-pointer"
                >
                  Get Your Smart Card
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
