import { Check, CreditCard, Landmark, Lock, QrCode, Smartphone } from 'lucide-react';

export type PaymentMethodId = 'upi' | 'netbanking' | 'card';
export type UpiFlowType = 'intent' | 'qr' | 'collect';

export interface SelectedPaymentInfo {
  method: PaymentMethodId;
  upiFlow: UpiFlowType;
  upiApp: string;
  upiId: string;
  bankCode: string;
  bankName: string;
  cardType: 'credit' | 'debit';
}

const UPI_APPS: { id: string; name: string; tag: string; accent: string; badge: string }[] = [
  { id: 'gpay', name: 'Google Pay', tag: 'GPay UPI', accent: '#1A73E8', badge: 'G' },
  { id: 'phonepe', name: 'PhonePe', tag: 'Instant UPI', accent: '#5F259F', badge: 'Pe' },
  { id: 'paytm', name: 'Paytm', tag: 'UPI & Wallet', accent: '#00BAF2', badge: 'Pt' },
  { id: 'bhim', name: 'BHIM UPI', tag: 'NPCI Official', accent: '#0B6B3A', badge: 'B' },
];

const UPI_FLOW_OPTIONS: { id: UpiFlowType; label: string; desc: string; Icon: typeof Smartphone }[] = [
  { id: 'intent', label: 'UPI Apps', desc: 'GPay, PhonePe, Paytm, BHIM', Icon: Smartphone },
  { id: 'qr', label: 'UPI QR', desc: 'Scan & pay from any app', Icon: QrCode },
  { id: 'collect', label: 'UPI ID', desc: 'Enter VPA handle directly', Icon: Check },
];

const POPULAR_BANKS: { code: string; name: string; short: string; color: string }[] = [
  { code: 'HDFC', name: 'HDFC Bank', short: 'HDFC', color: '#004C8F' },
  { code: 'ICIC', name: 'ICICI Bank', short: 'ICICI', color: '#F37021' },
  { code: 'SBIN', name: 'State Bank of India', short: 'SBI', color: '#22409A' },
  { code: 'UTIB', name: 'Axis Bank', short: 'AXIS', color: '#97144D' },
  { code: 'KKBK', name: 'Kotak Mahindra', short: 'KOTAK', color: '#ED1C24' },
  { code: 'YESB', name: 'Yes Bank', short: 'YES', color: '#0066B3' },
];

const OTHER_BANKS: { code: string; name: string }[] = [
  { code: 'BARB', name: 'Bank of Baroda' },
  { code: 'PUNB', name: 'Punjab National Bank' },
  { code: 'CNRB', name: 'Canara Bank' },
  { code: 'IDFB', name: 'IDFC FIRST Bank' },
  { code: 'INDB', name: 'IndusInd Bank' },
  { code: 'FDRL', name: 'Federal Bank' },
];

const CARD_NETWORKS = [
  { name: 'Visa', sub: 'Credit / Debit' },
  { name: 'Mastercard', sub: 'Credit / Debit' },
  { name: 'RuPay', sub: 'Domestic / Global' },
  { name: 'Amex', sub: 'Credit Card' },
];

interface PaymentMethodsPanelProps {
  value: SelectedPaymentInfo;
  onChange: (next: SelectedPaymentInfo) => void;
  cashfreeConfigured: boolean;
  cashfreeTestMode?: boolean;
}

export function getPaymentSummaryLabel(info: SelectedPaymentInfo): string {
  if (info.method === 'upi') {
    if (info.upiFlow === 'qr') return 'Cashfree UPI · Scan QR';
    if (info.upiFlow === 'collect') return `Cashfree UPI ID (${info.upiId.trim() || 'entered at checkout'})`;
    const found = UPI_APPS.find((a) => a.id === info.upiApp);
    return `Cashfree UPI · ${found?.name || 'UPI App'}`;
  }
  if (info.method === 'netbanking') {
    return `Cashfree Net Banking · ${info.bankName}`;
  }
  return `Cashfree ${info.cardType === 'debit' ? 'Debit' : 'Credit'} Card`;
}

export function isValidUpiHandle(vpa: string): boolean {
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,32}$/.test(vpa.trim());
}

export function PaymentMethodsPanel({ value, onChange, cashfreeConfigured, cashfreeTestMode }: PaymentMethodsPanelProps) {
  const tabs: { id: PaymentMethodId; label: string; Icon: typeof Smartphone }[] = [
    { id: 'upi', label: 'UPI & Apps', Icon: Smartphone },
    { id: 'netbanking', label: 'Net Banking', Icon: Landmark },
    { id: 'card', label: 'Cards', Icon: CreditCard },
  ];

  const handleSelectBank = (code: string, name: string) => {
    onChange({ ...value, bankCode: code, bankName: name });
  };

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <span className="font-display text-sm font-bold text-[#08162E]">Cashfree Payment Method</span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
          <Lock className="w-3.5 h-3.5 text-[#1746C8]" />
          {cashfreeConfigured ? 'Cashfree Secured' : cashfreeTestMode ? 'Sandbox Test Mode' : 'Cashfree Checkout'}
        </span>
      </div>

      {/* Method Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-200 bg-white">
        {tabs.map(({ id, label, Icon }) => {
          const active = value.method === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ ...value, method: id })}
              className={`py-3 px-2 flex flex-col sm:flex-row items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#2361F3] text-[#1746C8] bg-blue-50/50'
                  : 'border-transparent text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-4 space-y-3">
        {value.method === 'upi' && (
          <>
            <p className="text-xs text-slate-600">Choose your Cashfree UPI payment type:</p>
            <div className="grid grid-cols-3 gap-2">
              {UPI_FLOW_OPTIONS.map(({ id, label, desc, Icon }) => {
                const active = value.upiFlow === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChange({ ...value, upiFlow: id })}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#2361F3] bg-blue-50/60 ring-2 ring-[#2361F3]/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1 ${active ? 'text-[#1746C8]' : 'text-slate-500'}`} />
                    <p className="text-xs font-bold text-[#08162E] leading-tight">{label}</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{desc}</p>
                  </button>
                );
              })}
            </div>

            {value.upiFlow === 'intent' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {UPI_APPS.map((app) => {
                  const selected = value.upiApp === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => onChange({ ...value, upiApp: app.id })}
                      className={`relative p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#2361F3] bg-blue-50/60 ring-2 ring-[#2361F3]/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#2361F3] text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <div
                        className="w-8 h-8 rounded-lg text-white font-display font-bold text-xs flex items-center justify-center mb-2"
                        style={{ backgroundColor: app.accent }}
                      >
                        {app.badge}
                      </div>
                      <p className="text-xs font-bold text-[#08162E] leading-tight">{app.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{app.tag}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {value.upiFlow === 'qr' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#1746C8]/10 text-[#1746C8] flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="text-xs text-slate-600 leading-relaxed">
                  <p className="font-semibold text-[#08162E]">Instant Dynamic UPI QR via Cashfree</p>
                  <p className="mt-0.5">
                    When you proceed to pay, Cashfree displays a live scannable UPI QR code compatible with Google Pay,
                    PhonePe, Paytm, BHIM, and all NPCI UPI apps.
                  </p>
                </div>
              </div>
            )}

            {value.upiFlow === 'collect' && (
              <div className="pt-1 space-y-1.5">
                <label className="block text-xs font-medium text-[#08162E]">Enter your UPI ID (VPA)</label>
                <input
                  type="text"
                  value={value.upiId}
                  onChange={(e) => onChange({ ...value, upiId: e.target.value })}
                  placeholder="yourname@okhdfcbank"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30 font-mono"
                />
                <p className="text-[11px] text-slate-500">
                  A secure UPI collect request will be triggered inside Cashfree Checkout.
                </p>
              </div>
            )}
          </>
        )}

        {value.method === 'netbanking' && (
          <>
            <p className="text-xs text-slate-600">Choose your bank to pay via Cashfree Net Banking:</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {POPULAR_BANKS.map((bank) => {
                const selected = value.bankCode === bank.code;
                return (
                  <button
                    key={bank.code}
                    type="button"
                    onClick={() => handleSelectBank(bank.code, bank.name)}
                    className={`relative p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#2361F3] bg-blue-50/60 ring-2 ring-[#2361F3]/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: bank.color }}
                    >
                      {bank.short.slice(0, 3)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#08162E] truncate">{bank.name}</p>
                      <p className="text-[10px] text-slate-500">Net Banking</p>
                    </div>
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-[#2361F3] shrink-0 ml-auto" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="pt-1">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Other Indian banks</label>
              <select
                value={OTHER_BANKS.some((b) => b.code === value.bankCode) ? value.bankCode : ''}
                onChange={(e) => {
                  const found = OTHER_BANKS.find((b) => b.code === e.target.value);
                  if (found) handleSelectBank(found.code, found.name);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
              >
                <option value="">Select another bank...</option>
                {OTHER_BANKS.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {value.method === 'card' && (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...value, cardType: 'credit' })}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  value.cardType === 'credit'
                    ? 'border-[#2361F3] bg-blue-50 text-[#1746C8]'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Credit Card
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...value, cardType: 'debit' })}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  value.cardType === 'debit'
                    ? 'border-[#2361F3] bg-blue-50 text-[#1746C8]'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Debit Card
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CARD_NETWORKS.map((net) => (
                <div
                  key={net.name}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-center"
                >
                  <p className="text-xs font-bold text-[#08162E]">{net.name}</p>
                  <p className="text-[10px] text-slate-500">{net.sub}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed flex items-start gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#1746C8] shrink-0 mt-0.5" />
              <span>
                For your security, card number, expiry, and CVV are entered only inside Cashfree&apos;s encrypted
                PCI-DSS checkout window—never stored on TapCare.
              </span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
