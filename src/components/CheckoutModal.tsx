import { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, CreditCard, ShieldCheck, X } from 'lucide-react';
import { formatInr, generateOrderNumber, generateSafeDocId } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CartItem, ServerConfigStatus, UserAccount } from '../lib/types';
import { clampStr, isValidEmail, isValidPhone, isValidPinCode } from '../lib/validation';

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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    orderNumber: string;
    paymentState: string;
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

  const handleSubmit = async (e: React.FormEvent) => {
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

    setSubmitting(true);
    try {
      const orderId = generateSafeDocId('ord');
      const orderNumber = generateOrderNumber();

      // 1. Ask server to create Razorpay order (returns awaiting_config if keys aren't set yet)
      const payRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: Math.max(1, totalInr),
          receipt: orderNumber,
          notes: { tapCareId: userAccount.tapCareId, items: itemsSummary.slice(0, 100) },
        }),
      });
      const payData = (await payRes.json()) as {
        configured?: boolean;
        order?: { id: string };
        message?: string;
        error?: string;
      };

      const razorpayOrderId = payData.configured && payData.order?.id ? payData.order.id : '';

      // 2. Persist order securely to Firestore with status 'awaiting_payment' & 'Order Placed'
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
      if (razorpayOrderId) orderDoc.razorpayOrderId = razorpayOrderId;

      try {
        await setDoc(doc(db, 'orders', orderId), orderDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      // 3. Create in-app notification
      const notifId = generateSafeDocId('notif');
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          ownerId: userAccount.uid,
          title: `Order ${orderNumber} placed`,
          message: payData.configured
            ? `Razorpay order ${razorpayOrderId} initialized for ${formatInr(totalInr)}. Complete verification to begin personalization.`
            : `Order saved awaiting Razorpay payment confirmation (${formatInr(totalInr)}).`,
          channel: 'in_app',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking notification write
      }

      setResult({
        orderNumber,
        paymentState: payData.configured ? 'razorpay_ready' : 'awaiting_config',
        message: payData.configured
          ? `Your Razorpay order (${razorpayOrderId}) is created and awaiting signature verification. You can track status anytime in your dashboard.`
          : payData.message ||
            'Razorpay Test Mode credentials are not configured yet. Your order is saved with status "awaiting_payment".',
      });
      onOrderSuccess(orderNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#08162E]/60 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 p-6 sm:p-8 relative my-8">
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
              <p><strong className="text-[#08162E]">Payment Status:</strong> awaiting_payment (server-verified only)</p>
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
                {configStatus?.razorpayConfigured
                  ? 'Razorpay Test Mode active: UPI, Debit/Credit Cards, Net Banking, and Wallets verified server-side via HMAC-SHA256.'
                  : 'Razorpay integration is wired for server-side signature & webhook verification. Test credentials are awaiting configuration in Settings > Secrets, so orders are recorded cleanly as "awaiting_payment".'}
              </span>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-[#1746C8]" />
                <span>Server-verified payment flow</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'Creating Order...' : `Place Order · ${formatInr(totalInr)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
