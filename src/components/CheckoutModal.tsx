import { useState, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, CreditCard, ShieldCheck, X } from 'lucide-react';
import { formatInr, generateOrderNumber, generateSafeDocId } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CartItem, ServerConfigStatus, UserAccount } from '../lib/types';
import { clampStr, isValidEmail, isValidPhone, isValidPinCode } from '../lib/validation';
import {
  getPaymentSummaryLabel,
  isValidUpiHandle,
  PaymentMethodsPanel,
  type SelectedPaymentInfo,
} from './PaymentMethodsPanel';

interface CashfreeCheckoutResult {
  error?: { message?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: '_modal' | '_self' | '_blank';
  }) => Promise<CashfreeCheckoutResult>;
}

interface CashfreeWindow extends Window {
  Cashfree?: (options: { mode: 'sandbox' | 'production' }) => CashfreeInstance;
}

function loadCashfreeScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as CashfreeWindow).Cashfree) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[data-cashfree="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.dataset.cashfree = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  discountCode: string;
  discountInr: number;
  userAccount: UserAccount | null;
  configStatus: ServerConfigStatus | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOrderSuccess: (orderNumber: string) => void;
}

export function CheckoutModal({
  open,
  items,
  discountCode,
  discountInr,
  userAccount,
  configStatus,
  onClose,
  onRequireAuth,
  onOrderSuccess,
}: CheckoutModalProps) {
  const [fullName, setFullName] = useState(userAccount?.displayName || '');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState(userAccount?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [paymentInfo, setPaymentInfo] = useState<SelectedPaymentInfo>({
    method: 'upi',
    upiFlow: 'intent',
    upiApp: 'gpay',
    upiId: '',
    bankCode: 'HDFC',
    bankName: 'HDFC Bank',
    cardType: 'debit',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    orderNumber: string;
    paymentState: string;
    paymentLabel: string;
    message: string;
  } | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitPriceInr * i.quantity, 0);
  const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalInr = Math.max(0, subtotal - discountInr);
  const itemsSummary = items
    .map((i) => `${i.productName} × ${i.quantity}`)
    .join(', ')
    .slice(0, 400);
  const personalizationSummary = items
    .filter((i) => i.customization)
    .map((i) => `${i.customization?.patientName} (${i.customization?.bloodGroup}, ${i.customization?.finish})`)
    .join('; ')
    .slice(0, 240);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!userAccount) {
      onRequireAuth();
      return;
    }

    if (!clampStr(fullName, 120)) return setError('Please enter your full name.');
    if (!isValidPhone(mobile)) return setError('Please enter a valid mobile number.');
    if (!isValidEmail(email)) return setError('Please enter a valid email address.');
    if (clampStr(address, 300).length < 4) return setError('Please enter a complete delivery address.');
    if (!clampStr(city, 80) || !clampStr(stateName, 80)) return setError('Please enter your city and state.');
    if (!isValidPinCode(pinCode)) return setError('Please enter a valid PIN code.');
    if (paymentInfo.method === 'upi' && paymentInfo.upiFlow === 'collect' && !isValidUpiHandle(paymentInfo.upiId)) {
      return setError('Please enter a valid UPI ID (for example: name@okhdfcbank).');
    }

    const paymentLabel = getPaymentSummaryLabel(paymentInfo);
    const apiPaymentMethod: 'upi' | 'netbanking' | 'credit' | 'debit' =
      paymentInfo.method === 'card' ? paymentInfo.cardType : paymentInfo.method;

    setSubmitting(true);
    try {
      const orderId = generateSafeDocId('ord');
      const orderNumber = generateOrderNumber();

      // 1. Ask server to create Cashfree PG order (returns awaiting_config if keys aren't set yet)
      const payRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: Math.max(1, totalInr),
          receipt: orderNumber,
          paymentMethod: apiPaymentMethod,
          customer: {
            id: userAccount.uid,
            name: clampStr(fullName, 120),
            email: clampStr(email, 180),
            phone: clampStr(mobile, 20),
          },
          notes: {
            tapCareId: userAccount.tapCareId,
            items: itemsSummary.slice(0, 100),
            paymentMethod: paymentLabel.slice(0, 100),
          },
        }),
      });
      const payData = (await payRes.json()) as {
        configured?: boolean;
        mode?: 'sandbox' | 'production' | 'awaiting_config';
        order?: {
          id: string;
          cfOrderId?: string;
          paymentSessionId?: string;
          amount: number;
          currency: string;
        };
        message?: string;
        error?: string;
      };

      const cashfreeOrderId = payData.configured && payData.order?.id ? payData.order.id : '';

      // 2. Persist order securely to Firestore with schema-allowed fields only
      const orderDoc: Record<string, unknown> = {
        orderNumber,
        ownerId: userAccount.uid,
        customerName: clampStr(fullName, 120),
        mobile: clampStr(mobile, 20),
        email: clampStr(email, 180),
        address: clampStr(address, 300),
        city: clampStr(city, 80),
        state: clampStr(stateName, 80),
        pinCode: clampStr(pinCode, 12),
        itemsSummary,
        quantity: Math.max(1, Math.min(100, totalQty)),
        subtotalInr: subtotal,
        discountInr,
        totalInr,
        paymentStatus: 'awaiting_payment',
        orderStatus: 'Order Placed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (discountCode) orderDoc.discountCode = clampStr(discountCode, 32);
      if (personalizationSummary) orderDoc.personalizationSummary = personalizationSummary;
      if (cashfreeOrderId) orderDoc.cashfreeOrderId = cashfreeOrderId;

      try {
        await setDoc(doc(db, 'orders', orderId), orderDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      // 3. Create in-app notification including selected Cashfree payment method
      const notifId = generateSafeDocId('notif');
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          ownerId: userAccount.uid,
          title: `Order ${orderNumber} placed`,
          message: payData.configured
            ? `Cashfree order ${cashfreeOrderId} initialized via ${paymentLabel} for ${formatInr(totalInr)}.`
            : `Order saved awaiting payment via ${paymentLabel} (${formatInr(totalInr)}).`,
          channel: 'in_app',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking notification write
      }

      // 4. If Cashfree credentials are configured, open real Cashfree PG v3 Checkout modal
      if (payData.configured && payData.order?.paymentSessionId) {
        const sdkLoaded = await loadCashfreeScript();
        const CashfreeFactory = (window as CashfreeWindow).Cashfree;
        if (sdkLoaded && CashfreeFactory) {
          const cf = CashfreeFactory({
            mode: payData.mode === 'production' ? 'production' : 'sandbox',
          });

          const cfResult = await cf.checkout({
            paymentSessionId: payData.order.paymentSessionId,
            redirectTarget: '_modal',
          });

          if (cfResult?.error) {
            setResult({
              orderNumber,
              paymentState: 'cashfree_ready',
              paymentLabel,
              message:
                cfResult.error.message ||
                `Order ${orderNumber} (${cashfreeOrderId}) is saved with status "awaiting_payment" via ${paymentLabel}.`,
            });
            onOrderSuccess(orderNumber);
            return;
          }

          // Server-to-server order verification with Cashfree API
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId: cashfreeOrderId }),
            });
            const verifyData = (await verifyRes.json()) as {
              verified?: boolean;
              cfOrderId?: string;
              orderStatus?: string;
              error?: string;
            };
            setResult({
              orderNumber,
              paymentState: verifyData.verified ? 'verified' : 'awaiting_verification',
              paymentLabel,
              message: verifyData.verified
                ? `Payment verified with Cashfree (${verifyData.cfOrderId || cashfreeOrderId}) via ${paymentLabel}. Order confirmation will reflect shortly.`
                : verifyData.error || `Order ${orderNumber} is awaiting payment confirmation (${verifyData.orderStatus || 'PENDING'}).`,
            });
          } catch {
            setResult({
              orderNumber,
              paymentState: 'awaiting_verification',
              paymentLabel,
              message: `Checkout closed for ${orderNumber}; server status verification with Cashfree is pending.`,
            });
          }
          onOrderSuccess(orderNumber);
          return;
        }
      }

      setResult({
        orderNumber,
        paymentState: payData.configured ? 'cashfree_ready' : 'awaiting_config',
        paymentLabel,
        message: payData.configured
          ? `Your Cashfree order (${cashfreeOrderId}) is created for ${paymentLabel} and awaiting payment.`
          : payData.message ||
            `Order saved with preferred method ${paymentLabel} and status "awaiting_payment" until Cashfree credentials are added in Settings > Secrets.`,
      });
      onOrderSuccess(orderNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tc-backdrop-enter fixed inset-0 z-50 bg-[#08162E]/60 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="tc-modal-enter bg-white w-full max-w-2xl rounded-2xl border border-slate-200 p-6 sm:p-8 relative my-8">
        <button
          type="button"
          onClick={() => {
            setResult(null);
            onClose();
          }}
          aria-label="Close checkout"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-[#08162E] rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {result ? (
          <div className="text-center py-6 space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#2361F3] mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#08162E]">Order {result.orderNumber} Placed</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">{result.message}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs text-slate-600 max-w-md mx-auto space-y-1">
              <p><strong className="text-[#08162E]">Items:</strong> {itemsSummary}</p>
              <p><strong className="text-[#08162E]">Total Payable:</strong> <span className="tabular-nums">{formatInr(totalInr)}</span></p>
              <p><strong className="text-[#08162E]">Selected Method:</strong> {result.paymentLabel}</p>
              <p><strong className="text-[#08162E]">Payment Status:</strong> {result.paymentState === 'verified' ? 'verified (Cashfree server-checked)' : 'awaiting_payment (server-verified only)'}</p>
              <p><strong className="text-[#08162E]">Order Stage:</strong> Order Placed</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                onClose();
              }}
              className="px-6 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#08162E]">Delivery &amp; Checkout</h2>
              <p className="text-sm text-slate-600 mt-1">
                We only collect shipping details at checkout—no sensitive medical records are requested here.
              </p>
            </div>

            {!userAccount && (
              <div className="bg-blue-50 border border-[#6990ED]/40 rounded-xl p-4 flex items-center justify-between gap-4">
                <p className="text-sm text-[#08162E]">Sign in to link this order to your TapCare tracking timeline.</p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="px-4 py-2 text-xs font-semibold bg-[#2361F3] text-white rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Address</label>
                <input
                  type="text"
                  required
                  placeholder="Flat, building, street, landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30 tabular-nums"
                  />
                </div>
              </div>
            </div>

            <PaymentMethodsPanel
              value={paymentInfo}
              onChange={setPaymentInfo}
              cashfreeConfigured={Boolean(configStatus?.cashfreeConfigured)}
            />

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{itemsSummary}</span>
                <span className="font-semibold text-[#08162E] tabular-nums">{formatInr(subtotal)}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex items-center justify-between text-emerald-700 text-xs">
                  <span>Discount ({discountCode})</span>
                  <span className="tabular-nums">-{formatInr(discountInr)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 font-bold text-[#08162E]">
                <span>Total Amount</span>
                <span className="tabular-nums">{formatInr(totalInr)}</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <CreditCard className="w-4 h-4 text-[#1746C8] shrink-0 mt-0.5" />
              <span>
                {configStatus?.cashfreeConfigured
                  ? `Ready to launch Cashfree Checkout (${configStatus.cashfreeEnv}) for ${getPaymentSummaryLabel(paymentInfo)} with server-side status verification.`
                  : 'UPI Apps, UPI QR, UPI ID, Net Banking, and Cards are connected to Cashfree Payment Gateway. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Settings > Secrets to enable live payment capture—until then, orders are saved cleanly as "awaiting_payment".'}
              </span>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-[#1746C8]" />
                <span>Cashfree server-verified flow</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting
                  ? 'Creating Order...'
                  : configStatus?.cashfreeConfigured
                    ? `Pay ${formatInr(totalInr)}`
                    : `Place Order · ${formatInr(totalInr)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
