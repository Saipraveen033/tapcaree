import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { Analytics } from '@vercel/analytics/react';
import { TapCareCrm } from './components/TapCareCrm';
import { AuthModal } from './components/AuthModal';
import { CardStoreSection } from './components/CardStoreSection';
import { CardStudio } from './components/CardStudio';
import { CareAiPage } from './components/CareAiPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { DoctorDashboard } from './components/DoctorDashboard';
import { EmergencyPage } from './components/EmergencyPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HospitalDashboard } from './components/HospitalDashboard';
import { LandingPage } from './components/LandingPage';
import { PatientDashboard } from './components/PatientDashboard';
import { SmartRingPage } from './components/SmartRingPage';
import { SmartWatchPage } from './components/SmartWatchPage';
import {
  ADMIN_EMAIL,
  DEFAULT_PLANS,
  DEFAULT_PRODUCTS,
  generateSafeDocId,
  generateTapCareId,
} from './lib/constants';
import { auth, db, testConnection } from './lib/firebase';
import type {
  AppView,
  CardProduct,
  CardTier,
  CartItem,
  ServerConfigStatus,
  SubscriptionPlan,
  UserAccount,
  UserRole,
} from './lib/types';

function AppInner() {
  const [view, setView] = useState<AppView>('landing');
  const [emergencyLookupId, setEmergencyLookupId] = useState('');
  const [studioTier, setStudioTier] = useState<CardTier>('standard');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [preferredRole, setPreferredRole] = useState<UserRole>('patient');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [products, setProducts] = useState<CardProduct[]>(DEFAULT_PRODUCTS);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_PLANS);
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutDiscount, setCheckoutDiscount] = useState({ code: '', amount: 0 });
  const [toast, setToast] = useState('');
  const [navTransitionKey, setNavTransitionKey] = useState(0);
  const mainRef = useRef<HTMLElement | null>(null);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  }, []);

  // Parse ?emergency=TC-... URL parameter and standalone /crm route on first load
  useEffect(() => {
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (pathname === '/crm' || params.get('crm') === 'true') {
      setView('admin');
      return;
    }
    const emId = params.get('emergency');
    if (emId) {
      setEmergencyLookupId(emId);
      setView('emergency');
    }
  }, []);

  // Startup Firestore connectivity check + server config status
  useEffect(() => {
    testConnection().catch(() => {});
    fetch('/api/config/status')
      .then((r) => r.json())
      .then((data: ServerConfigStatus) => setConfigStatus(data))
      .catch(() => {});
  }, []);

  // Smooth scroll-reveal for below-the-fold sections across every page
  useEffect(() => {
    setNavTransitionKey((k) => k + 1);

    const container = mainRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') return;

    const sections = Array.from(container.querySelectorAll<HTMLElement>('section'));
    const toReveal: HTMLElement[] = [];

    sections.forEach((sec, idx) => {
      if (idx === 0) return; // keep hero / first section instantly visible
      const rect = sec.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        sec.classList.add('tc-reveal');
        toReveal.push(sec);
      }
    });

    if (toReveal.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('tc-reveal-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -36px 0px' },
    );

    toReveal.forEach((el) => observer.observe(el));

    // Also reveal all sections cleanly when jumping via anchor links or scrolling quickly
    const revealVisibleFallback = () => {
      toReveal.forEach((el) => {
        if (!el.classList.contains('tc-reveal-visible')) {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 1.1) {
            el.classList.add('tc-reveal-visible');
            observer.unobserve(el);
          }
        }
      });
    };
    window.addEventListener('scroll', revealVisibleFallback, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', revealVisibleFallback);
    };
  }, [view]);

  const refreshCatalog = useCallback(async () => {
    try {
      const [prodSnap, planSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(20))),
        getDocs(query(collection(db, 'plans'), limit(20))),
      ]);
      if (!prodSnap.empty) {
        setProducts(
          prodSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CardProduct, 'id'>) }))
            .sort((a, b) => a.sortOrder - b.sortOrder),
        );
      } else {
        setProducts(DEFAULT_PRODUCTS);
      }
      if (!planSnap.empty) {
        setPlans(
          planSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionPlan, 'id'>) }))
            .sort((a, b) => a.sortOrder - b.sortOrder),
        );
      } else {
        setPlans(DEFAULT_PLANS);
      }
    } catch {
      // Keep default catalog visible if rules/network aren't seeded yet
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Listen to Firebase Auth state & ensure UserAccount exists
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setAuthReady(true);
        return;
      }

      try {
        const ref = doc(db, 'users', user.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          setUserAccount(snap.data() as UserAccount);
        } else {
          const newAccount: UserAccount = {
            uid: user.uid,
            displayName: (user.displayName || user.email?.split('@')[0] || 'TapCare User').slice(0, 120),
            email: (user.email || '').slice(0, 180),
            role: preferredRole,
            tapCareId: generateTapCareId(user.displayName || 'TC'),
            status: 'active',
          };
          if (user.emailVerified) {
            await setDoc(ref, {
              ...newAccount,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setUserAccount(newAccount);
        }
      } catch {
        setUserAccount({
          uid: user.uid,
          displayName: user.displayName || 'TapCare User',
          email: user.email || '',
          role: preferredRole,
          tapCareId: generateTapCareId('TC'),
          status: 'active',
        });
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [preferredRole]);

  const handleNavigate = (nextView: AppView, sectionId?: string) => {
    if ((nextView === 'patient' || nextView === 'doctor' || nextView === 'hospital') && !firebaseUser) {
      setView(nextView);
      setAuthModalOpen(true);
      return;
    }

    if (nextView === 'admin') {
      return;
    }

    setView(nextView);
    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddToCart = (product: CardProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id && !i.customization);
      if (existing) {
        return prev.map((i) => (i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: product.id,
          productId: product.id,
          productName: product.name,
          tier: product.slug,
          unitPriceInr: product.priceInr,
          quantity: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
    setCartOpen(true);
    showToast(`${product.name} added to your bag.`);
  };

  const handleAddCustomized = (item: CartItem) => {
    setCart((prev) => [...prev, item]);
    setCartOpen(true);
  };

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (!userAccount || !firebaseUser) {
      setAuthModalOpen(true);
      showToast('Sign in to activate or request a TapCare subscription plan.');
      return;
    }
    try {
      const subId = generateSafeDocId('sub');
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      await setDoc(doc(db, 'subscriptions', subId), {
        ownerId: userAccount.uid,
        planId: plan.id,
        planName: plan.name,
        audience: plan.audience,
        priceInr: plan.priceInr,
        billingLabel: plan.billingLabel,
        status: plan.priceInr === 0 ? 'active' : 'awaiting_payment',
        renewalDate: nextYear.toISOString().slice(0, 10),
        invoiceNumber: `INV-2026-${Math.floor(10000 + Math.random() * 89999)}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        plan.priceInr === 0
          ? `${plan.name} plan activated on your account.`
          : `${plan.name} plan requested (awaiting Razorpay payment verification).`,
      );
      setView('patient');
    } catch {
      showToast('Unable to save subscription right now.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('landing');
    showToast('Signed out of TapCare.');
  };

  if (view === 'emergency') {
    return (
      <div key="emergency-view" className="tc-page-enter">
        <EmergencyPage
          tapCareId={emergencyLookupId}
          onBackHome={() => {
            window.history.replaceState({}, '', window.location.pathname);
            setView('landing');
          }}
        />
      </div>
    );
  }

  if (view === 'admin') {
    return (
      <div key="crm-view" className="tc-page-enter">
        <TapCareCrm
          authReady={authReady}
          isAdmin={isAdmin}
          userAccount={userAccount}
          products={products}
          plans={plans}
          onRefreshCatalog={refreshCatalog}
          onSignOut={async () => {
            await signOut(auth);
            showToast('Signed out of TapCare CRM.');
          }}
          onExitToSite={() => {
            window.history.replaceState({}, '', '/');
            setView('landing');
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#08162E]">
      {navTransitionKey > 1 && <div key={navTransitionKey} className="tc-route-bar" aria-hidden="true" />}

      <Header
        currentView={view}
        userAccount={userAccount}
        cartCount={cart.reduce((s, i) => s + i.quantity, 0)}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      <main ref={mainRef} className="flex-1 overflow-x-clip">
        <div key={view} className="tc-page-enter">
        {view === 'landing' && (
          <LandingPage
            products={products}
            plans={plans}
            onNavigate={handleNavigate}
            onAddToCart={handleAddToCart}
            onCustomize={(tier) => {
              setStudioTier(tier);
              handleNavigate('studio');
            }}
            onSelectPlan={handleSelectPlan}
          />
        )}

        {view === 'care-ai' && <CareAiPage onNavigate={handleNavigate} />}

        {view === 'watch' && <SmartWatchPage onNavigate={handleNavigate} />}

        {view === 'ring' && <SmartRingPage onNavigate={handleNavigate} />}

        {view === 'store' && (
          <CardStoreSection
            standalone
            products={products}
            onAddToCart={handleAddToCart}
            onCustomize={(tier) => {
              setStudioTier(tier);
              handleNavigate('studio');
            }}
          />
        )}

        {view === 'studio' && (
          <CardStudio
            products={products}
            initialTier={studioTier}
            userAccount={userAccount}
            onAddCustomizedToCart={handleAddCustomized}
            onRequireAuth={() => setAuthModalOpen(true)}
            onProceedToCheckout={(item) => {
              setCart([item]);
              setCheckoutDiscount({ code: '', amount: 0 });
              setCheckoutOpen(true);
            }}
          />
        )}

        {view === 'patient' && userAccount && (
          <PatientDashboard
            userAccount={userAccount}
            onSignOut={handleSignOut}
            onOpenStudio={() => handleNavigate('studio')}
            onOpenEmergency={(id) => {
              setEmergencyLookupId(id);
              setView('emergency');
            }}
          />
        )}

        {view === 'doctor' && userAccount && (
          <DoctorDashboard
            userAccount={userAccount}
            onSignOut={handleSignOut}
            onViewPricing={() => handleNavigate('landing', 'pricing')}
          />
        )}

        {view === 'hospital' && userAccount && (
          <HospitalDashboard
            userAccount={userAccount}
            onSignOut={handleSignOut}
            onViewPricing={() => handleNavigate('landing', 'pricing')}
          />
        )}

        {(view === 'patient' || view === 'doctor' || view === 'hospital') && !userAccount && authReady && (
          <div className="py-24 px-4 text-center max-w-md mx-auto">
            <h1 className="font-display text-2xl font-bold text-[#08162E] mb-2">Sign in required</h1>
            <p className="text-sm text-slate-600 mb-6">
              Please authenticate to access your protected TapCare healthcare portal.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-6 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}
        </div>
      </main>

      {view === 'landing' ||
      view === 'care-ai' ||
      view === 'watch' ||
      view === 'ring' ||
      view === 'store' ||
      view === 'studio' ? (
        <Footer onNavigate={handleNavigate} />
      ) : null}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignedIn={(role) => {
          setPreferredRole(role);
          if (view === 'landing') {
            setView(role);
          }
          showToast('Signed in to TapCare.');
        }}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={(id, delta) =>
          setCart((prev) =>
            prev
              .map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item))
              .filter((item) => item.quantity > 0),
          )
        }
        onRemove={(id) => setCart((prev) => prev.filter((item) => item.id !== id))}
        onProceedCheckout={(code, amount) => {
          setCartOpen(false);
          setCheckoutDiscount({ code, amount });
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        discountCode={checkoutDiscount.code}
        discountInr={checkoutDiscount.amount}
        userAccount={userAccount}
        configStatus={configStatus}
        onClose={() => setCheckoutOpen(false)}
        onRequireAuth={() => setAuthModalOpen(true)}
        onOrderSuccess={(orderNumber) => {
          setCart([]);
          showToast(`Order ${orderNumber} saved.`);
        }}
      />

      {toast && (
        <div
          role="status"
          className="tc-toast-enter fixed bottom-5 right-5 z-50 bg-[#08162E] text-white text-sm px-4 py-3 rounded-xl shadow-lg border border-slate-700"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
      <Analytics />
    </ErrorBoundary>
  );
}
