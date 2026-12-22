import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { DISCOUNT_CODES, formatInr } from '../lib/constants';
import type { CartItem } from '../lib/types';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onProceedCheckout: (discountCode: string, discountInr: number) => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onProceedCheckout,
}: CartDrawerProps) {
  const [codeInput, setCodeInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const promo = appliedCode ? DISCOUNT_CODES[appliedCode] : null;
  const discount = promo
    ? promo.type === 'percent'
      ? Math.round((subtotal * promo.value) / 100)
      : Math.min(subtotal, promo.value)
    : 0;
  const total = Math.max(0, subtotal - discount);

  const handleApplyCode = () => {
    const clean = codeInput.trim().toUpperCase();
    if (!clean) {
      setAppliedCode('');
      setCodeError('');
      return;
    }
    if (DISCOUNT_CODES[clean]) {
      setAppliedCode(clean);
      setCodeError('');
    } else {
      setCodeError('Code not recognized. Try TAP10, HEALTH50, or FAMILY15.');
      setAppliedCode('');
    }
  };

  return (
    <div className="tc-backdrop-enter fixed inset-0 z-50 flex justify-end bg-[#08162E]/50" role="dialog" aria-modal="true">
      <div className="tc-drawer-enter w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#2361F3]" />
            <h2 className="font-display text-lg font-bold text-[#08162E]">Your Card Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 text-slate-500 hover:text-[#08162E] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-[#08162E]">Your bag is empty</p>
              <p className="text-xs text-slate-500 mt-1">Select a TapCare smart card or customize one in the 3D Studio.</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex gap-4 pb-4 border-b border-slate-100">
                <div className="w-20 h-14 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                  {item.imageUrl && !failedImages[item.id] ? (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full tapcare-card-surface flex items-center justify-center text-[10px] font-bold text-white">
                      TAPCARE
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#08162E] truncate">{item.productName}</p>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.productName}`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.customization && (
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.customization.patientName} · {item.customization.bloodGroup} · {item.customization.finish}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-[#08162E] tabular-nums">
                      {formatInr(item.unitPriceInr * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 bg-slate-50 space-y-4">
            <div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Promo code (e.g. TAP10)"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
                <button
                  type="button"
                  onClick={handleApplyCode}
                  className="px-4 py-2 text-sm font-medium text-[#1746C8] border border-[#2361F3]/40 bg-white hover:bg-blue-50 rounded-lg cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {codeError && <p className="text-xs text-red-600 mt-1.5">{codeError}</p>}
              {appliedCode && promo && (
                <p className="text-xs text-emerald-700 mt-1.5">
                  Applied {appliedCode} — {promo.label}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatInr(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCode})</span>
                  <span className="tabular-nums">-{formatInr(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Shipping (Pan-India)</span>
                <span>Free</span>
              </div>
              <div className="flex justify-between font-bold text-[#08162E] text-base pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="tabular-nums">{formatInr(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onProceedCheckout(appliedCode, discount)}
              className="w-full py-3 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
            <p className="text-[11px] text-center text-slate-500">
              Supports GPay · PhonePe · Paytm · BHIM · Net Banking · Cards
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
