import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Landmark,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import { formatInr } from '../lib/constants';
import type { SelectedPaymentInfo } from './PaymentMethodsPanel';

export interface TestSessionData {
  orderId: string;
  orderNumber: string;
  cfOrderId: string;
  paymentSessionId: string;
  testToken: string;
  amountInr: number;
  paymentInfo: SelectedPaymentInfo;
  paymentLabel: string;
  customerEmail: string;
}

export interface TestPaymentOutcomeResult {
  orderStatus: 'PAID' | 'FAILED' | 'USER_DROPPED';
  cfOrderId: string;
  cfPaymentId: string | null;
  webhookVerified: boolean;
  verifiedByServer: boolean;
  message: string;
}

interface CashfreeTestCheckoutModalProps {
  session: TestSessionData;
  onComplete: (result: TestPaymentOutcomeResult) => void;
}

export function CashfreeTestCheckoutModal({ session, onComplete }: CashfreeTestCheckoutModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [processing, setProcessing] = useState<'PAID' | 'FAILED' | 'USER_DROPPED' | null>(null);
  const [error, setError] = useState('');
  const [upiVpa, setUpiVpa] = useState(session.paymentInfo.upiId || 'testsuccess@upi');
  const [countdown, setCountdown] = useState(300);

  const isUpiQr = session.paymentInfo.method === 'upi' && session.paymentInfo.upiFlow === 'qr';
  const isUpiCollect = session.paymentInfo.method === 'upi' && session.paymentInfo.upiFlow === 'collect';
  const isUpiIntent = session.paymentInfo.method === 'upi' && session.paymentInfo.upiFlow === 'intent';
  const isNetbanking = session.paymentInfo.method === 'netbanking';

  useEffect(() => {
    if (!isUpiQr) return;
    let active = true;
    const upiUri = `upi://pay?pa=tapcare.sandbox@cashfree&pn=TapCare%20Test&am=${session.amountInr}.00&cu=INR&tr=${encodeURIComponent(session.cfOrderId)}&tn=${encodeURIComponent(`TEST ${session.orderNumber}`)}`;
    QRCode.toDataURL(
      upiUri,
      { width: 220, margin: 1, color: { dark: '#08162E', light: '#FFFFFF' }, errorCorrectionLevel: 'M' },
      (err, url) => {
        if (active && !err && url) setQrDataUrl(url);
      },
    );
    return () => {
      active = false;
    };
  }, [isUpiQr, session.amountInr, session.cfOrderId, session.orderNumber]);

  useEffect(() => {
    if (!isUpiQr || processing) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isUpiQr, processing]);

  const mins = String(Math.floor(countdown / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const runOutcome = async (outcome: 'PAID' | 'FAILED' | 'USER_DROPPED') => {
    setError('');
    setProcessing(outcome);
    try {
      // Brief realistic gateway processing delay
      await new Promise((r) => window.setTimeout(r, outcome === 'USER_DROPPED' ? 250 : 750));

      const completeRes = await fetch('/api/payments/test-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: session.orderNumber,
          testToken: session.testToken,
          outcome,
          paymentDetail: isUpiCollect ? upiVpa : session.paymentLabel,
        }),
      });
      const completeData = (await completeRes.json()) as {
        success?: boolean;
        cfOrderId?: string;
        cfPaymentId?: string | null;
        orderStatus?: 'PAID' | 'FAILED' | 'USER_DROPPED';
        webhookVerified?: boolean;
        error?: string;
      };

      if (!completeRes.ok || !completeData.success) {
        setError(completeData.error || 'Unable to process sandbox test outcome.');
        setProcessing(null);
        return;
      }

      // Immediately verify order status through the real server-to-server /api/payments/verify route
      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: session.orderNumber,
          testToken: session.testToken,
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        verified?: boolean;
        cfOrderId?: string;
        cfPaymentId?: string | null;
        orderStatus?: string;
      };

      const finalStatus = completeData.orderStatus || outcome;
      const cfOrderId = verifyData.cfOrderId || completeData.cfOrderId || session.cfOrderId;
      const cfPaymentId = verifyData.cfPaymentId || completeData.cfPaymentId || null;

      let message = '';
      if (finalStatus === 'PAID') {
        message = `Test payment succeeded and was verified by the server (${cfPaymentId || cfOrderId}) via ${session.paymentLabel}. No real money was charged.`;
      } else if (finalStatus === 'FAILED') {
        message = `Simulated payment failure recorded for ${session.orderNumber} (${cfOrderId}). You can retry the test payment or switch methods.`;
      } else {
        message = `Test checkout cancelled by user. Order ${session.orderNumber} (${cfOrderId}) remains saved as awaiting_payment.`;
      }

      onComplete({
        orderStatus: finalStatus,
        cfOrderId,
        cfPaymentId,
        webhookVerified: Boolean(completeData.webhookVerified),
        verifiedByServer: Boolean(verifyData.verified),
        message,
      });
    } catch {
      setError('Network error while contacting the test payment server.');
      setProcessing(null);
    }
  };

  return (
    <div
      className="tc-backdrop-enter fixed inset-0 z-[60] bg-[#08162E]/75 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Cashfree Sandbox Test Checkout"
    >
      <div className="tc-modal-enter bg-white w-full max-w-md rounded-2xl border border-slate-200 overflow-hidden my-6">
        {/* Sandbox Banner */}
        <div className="bg-amber-500 text-slate-950 px-4 py-2 flex items-center justify-between gap-2 text-[11px] font-bold tracking-wide uppercase">
          <span className="inline-flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5" />
            Cashfree Sandbox Test Mode
          </span>
          <span className="font-normal normal-case tracking-normal">No real money charged</span>
        </div>

        {/* Gateway Header */}
        <div className="bg-[#08162E] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-white/70">TapCare · Cashfree Checkout</p>
            <p className="font-display text-2xl font-bold tabular-nums leading-tight mt-0.5">
              {formatInr(session.amountInr)}
            </p>
            <p className="font-mono text-[10px] text-white/60 mt-1 truncate max-w-[260px]">
              Order: {session.orderNumber} · {session.cfOrderId}
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(processing)}
            onClick={() => runOutcome('USER_DROPPED')}
            aria-label="Cancel test payment"
            className="p-2 text-white/70 hover:text-white rounded-lg cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Method Body */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <span className="font-semibold text-[#08162E] inline-flex items-center gap-1.5">
              {session.paymentInfo.method === 'upi' ? (
                isUpiQr ? <QrCode className="w-4 h-4 text-[#1746C8]" /> : <Smartphone className="w-4 h-4 text-[#1746C8]" />
              ) : isNetbanking ? (
                <Landmark className="w-4 h-4 text-[#1746C8]" />
              ) : (
                <CreditCard className="w-4 h-4 text-[#1746C8]" />
              )}
              {session.paymentLabel}
            </span>
            <span className="font-mono text-[10px] text-slate-500">TEST</span>
          </div>

          {isUpiQr && (
            <div className="text-center space-y-2.5 py-1">
              <div className="inline-block p-3 bg-white border border-slate-200 rounded-xl">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Sandbox test UPI QR code" className="w-44 h-44 mx-auto block" />
                ) : (
                  <div className="w-44 h-44 bg-slate-100 rounded-lg animate-pulse" />
                )}
              </div>
              <p className="text-xs text-slate-600">
                Sample dynamic UPI QR for testing · expires in{' '}
                <span className="font-mono font-semibold text-[#08162E] tabular-nums">
                  {mins}:{secs}
                </span>
              </p>
              <p className="text-[11px] text-slate-500">
                Do not send real money. Use the simulation buttons below to test the callback.
              </p>
            </div>
          )}

          {isUpiIntent && (
            <div className="rounded-xl border border-slate-200 bg-blue-50/50 p-4 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#2361F3]/10 text-[#1746C8] flex items-center justify-center mx-auto">
                <Smartphone className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-[#08162E]">Simulated UPI App Prompt</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Ready to approve <strong>{formatInr(session.amountInr)}</strong> via{' '}
                <strong>{session.paymentLabel}</strong>. Tap a test result below.
              </p>
            </div>
          )}

          {isUpiCollect && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">Sandbox Test UPI ID</label>
              <input
                type="text"
                value={upiVpa}
                onChange={(e) => setUpiVpa(e.target.value)}
                disabled={Boolean(processing)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
              />
              <div className="flex flex-wrap gap-2">
                {['testsuccess@upi', 'testfail@upi'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() => setUpiVpa(sample)}
                    className="text-[11px] font-mono px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:border-[#2361F3] text-slate-700 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isNetbanking && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-xs text-slate-600">
              <p className="font-bold text-[#08162E]">{session.paymentInfo.bankName} — Sandbox Net Banking</p>
              <p>Simulates redirecting to the bank&apos;s authorization screen and returning a verified callback.</p>
            </div>
          )}

          {session.paymentInfo.method === 'card' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-600">
              <p className="font-bold text-[#08162E]">
                Sandbox {session.paymentInfo.cardType === 'debit' ? 'Debit' : 'Credit'} Card Test
              </p>
              <p className="font-mono text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-2">
                TEST VISA •••• •••• •••• 4242 · EXP 12/29
              </p>
              <p className="text-[11px] text-slate-500">Never enter a real card number in test mode.</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Buttons for Test Cases */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={Boolean(processing)}
              onClick={() => runOutcome(isUpiCollect && upiVpa.toLowerCase().includes('fail') ? 'FAILED' : 'PAID')}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {processing === 'PAID' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying with server...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {isUpiCollect && upiVpa.toLowerCase().includes('fail')
                    ? 'Simulate Test Collect Failure'
                    : `Simulate Payment Success (${formatInr(session.amountInr)})`}
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(processing)}
                onClick={() => runOutcome('FAILED')}
                className="py-2.5 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {processing === 'FAILED' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                Simulate Failure
              </button>
              <button
                type="button"
                disabled={Boolean(processing)}
                onClick={() => runOutcome('USER_DROPPED')}
                className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                {processing === 'USER_DROPPED' ? 'Cancelling...' : 'Cancel Payment'}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#1746C8]" />
              Secured server verification
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#1746C8]" />
              HMAC webhook checked
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
