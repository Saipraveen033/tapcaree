import { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { BookmarkCheck, RotateCw, ShoppingBag, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { BLOOD_GROUPS, CARD_TEMPLATES, formatInr, generateSafeDocId } from '../lib/constants';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CardFinish, CardProduct, CardTier, CartItem, UserAccount } from '../lib/types';
import { clampStr } from '../lib/validation';
import { SmartCard3D } from './SmartCard3D';

interface CardStudioProps {
  products: CardProduct[];
  initialTier: CardTier;
  userAccount: UserAccount | null;
  onAddCustomizedToCart: (item: CartItem) => void;
  onRequireAuth: () => void;
  onProceedToCheckout: (item: CartItem) => void;
}

export function CardStudio({
  products,
  initialTier,
  userAccount,
  onAddCustomizedToCart,
  onRequireAuth,
  onProceedToCheckout,
}: CardStudioProps) {
  const [tier, setTier] = useState<CardTier>(initialTier);
  const [templateId, setTemplateId] = useState(CARD_TEMPLATES[0].id);
  const [primaryColor, setPrimaryColor] = useState(CARD_TEMPLATES[0].primaryColor);
  const [accentColor, setAccentColor] = useState(CARD_TEMPLATES[0].accentColor);
  const [finish, setFinish] = useState<CardFinish>(CARD_TEMPLATES[0].finish);
  const [patientName, setPatientName] = useState(userAccount?.displayName || 'Aarav Sharma');
  const [tapCareId, setTapCareId] = useState(userAccount?.tapCareId || 'TC-DEMO-2026');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [emergencyContact, setEmergencyContact] = useState('+91 98765 43210');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const selectedProduct = products.find((p) => p.slug === tier) || products[0];

  const handleSelectTemplate = (id: string) => {
    const tpl = CARD_TEMPLATES.find((t) => t.id === id);
    if (!tpl) return;
    setTemplateId(tpl.id);
    setPrimaryColor(tpl.primaryColor);
    setAccentColor(tpl.accentColor);
    setFinish(tpl.finish);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice('Please select a photo under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const buildCartItem = (): CartItem => ({
    id: `custom_${tier}_${Date.now()}`,
    productId: selectedProduct.id,
    productName: `${selectedProduct.name} (Custom)`,
    tier,
    unitPriceInr: selectedProduct.priceInr,
    quantity: 1,
    imageUrl: selectedProduct.imageUrl,
    customization: {
      templateId,
      primaryColor,
      accentColor,
      finish,
      patientName: clampStr(patientName, 80) || 'Patient Name',
      tapCareId: clampStr(tapCareId, 32).toUpperCase() || 'TC-DEMO-2026',
      bloodGroup,
      emergencyContact: clampStr(emergencyContact, 24),
    },
  });

  const handleSaveDesign = async () => {
    if (!userAccount) {
      onRequireAuth();
      return;
    }
    const currentUid = auth.currentUser?.uid || userAccount.uid;
    const rawId = clampStr(tapCareId, 32).toUpperCase().replace(/[^A-Z0-9\-]/g, '');
    const safeTapCareId = rawId.length >= 4 ? rawId : userAccount.tapCareId || 'TC-DEMO-2026';

    setSaving(true);
    setNotice('');
    try {
      const designId = generateSafeDocId('design');
      await setDoc(doc(db, 'cardDesigns', designId), {
        ownerId: currentUid,
        templateId: clampStr(templateId, 60) || 'core-blue',
        cardTier: tier,
        primaryColor: clampStr(primaryColor, 20) || '#1746C8',
        accentColor: clampStr(accentColor, 20) || '#3772FF',
        finish,
        patientName: clampStr(patientName, 80) || 'Patient Name',
        tapCareId: safeTapCareId,
        bloodGroup: clampStr(bloodGroup, 16) || 'O+',
        emergencyContact: clampStr(emergencyContact, 24),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNotice('Card design saved to your account.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cardDesigns');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="py-12 lg:py-16 bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#1746C8] mb-1">Interactive 3D Card Studio</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              Design your TapCare Smart Card
            </h1>
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            Drag to rotate in 3D, switch between front and back, and preview your privacy-first emergency QR code
            updating live.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* 3D Viewport Column */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden lg:sticky lg:top-24">
            <div className="bg-slate-100/80 relative">
              <SmartCard3D
                patientName={patientName}
                tapCareId={tapCareId}
                bloodGroup={bloodGroup}
                emergencyContact={emergencyContact}
                primaryColor={primaryColor}
                accentColor={accentColor}
                finish={finish}
                tierLabel={selectedProduct.name.replace('TapCare ', '')}
                photoDataUrl={photoDataUrl}
                viewSide={viewSide}
                zoom={zoom}
                autoFloat={false}
                heightClass="h-[400px] sm:h-[460px]"
              />
            </div>

            {/* Clean bottom control dock below the WebGL canvas */}
            <div className="px-5 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-white">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewSide('front')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    viewSide === 'front' ? 'bg-white text-[#08162E] shadow-sm' : 'text-slate-600 hover:text-[#08162E]'
                  }`}
                >
                  Front View
                </button>
                <button
                  type="button"
                  onClick={() => setViewSide('back')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    viewSide === 'back' ? 'bg-white text-[#08162E] shadow-sm' : 'text-slate-600 hover:text-[#08162E]'
                  }`}
                >
                  Back View
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                  aria-label="Zoom out"
                  className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-slate-600 tabular-nums w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                  aria-label="Zoom in"
                  className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewSide((s) => (s === 'front' ? 'back' : 'front'));
                  }}
                  aria-label="Flip card"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer ml-1"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Flip
                </button>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-500">
              QR link resolves to <span className="font-mono text-[#1746C8]">/?emergency={tapCareId || 'TC-DEMO-2026'}</span> — only opted-in emergency info is shown.
            </div>
          </div>

          {/* Controls Column */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
            <div>
              <label className="block text-xs font-semibold text-[#08162E] mb-2">Card Tier</label>
              <div className="grid grid-cols-3 gap-2">
                {products.filter((p) => p.active).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTier(p.slug)}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      tier === p.slug ? 'border-[#2361F3] bg-blue-50/70' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#08162E]">{p.name.replace('TapCare ', '')}</p>
                    <p className="text-xs font-mono text-[#1746C8] tabular-nums mt-0.5">{formatInr(p.priceInr)}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#08162E] mb-2">Color Template</label>
              <div className="grid grid-cols-2 gap-2.5">
                {CARD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                      templateId === tpl.id ? 'border-[#2361F3] bg-blue-50/60' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-md shrink-0 border border-white/40"
                      style={{ background: `linear-gradient(135deg, ${tpl.primaryColor}, ${tpl.accentColor})` }}
                    />
                    <span className="text-xs font-medium text-[#08162E] leading-tight">{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#08162E] mb-1.5">Primary Color</label>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#08162E] mb-1.5">Surface Finish</label>
                <select
                  value={finish}
                  onChange={(e) => setFinish(e.target.value as CardFinish)}
                  className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="matte">Matte</option>
                  <option value="satin">Satin</option>
                  <option value="brushed-metal">Brushed Metal</option>
                </select>
              </div>
            </div>

            <div className="space-y-3.5 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Patient Name</label>
                <input
                  type="text"
                  maxLength={80}
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">TapCare ID</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={tapCareId}
                    onChange={(e) => setTapCareId(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact Number</label>
                <input
                  type="tel"
                  maxLength={24}
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Profile Photo (Optional)</label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#08162E] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(null)}
                      className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {notice && (
              <p className="text-xs text-[#1746C8] bg-blue-50 border border-[#6990ED]/40 rounded-lg px-3 py-2">
                {notice}
              </p>
            )}

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-slate-600">{selectedProduct.name}</span>
                <span className="font-display text-lg font-bold text-[#08162E] tabular-nums">
                  {formatInr(selectedProduct.priceInr)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onAddCustomizedToCart(buildCartItem());
                  setNotice('Added customized card to your bag.');
                }}
                className="w-full py-3 bg-[#2361F3] hover:bg-[#1746C8] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Add Custom Card to Bag
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDesign}
                  className="py-2.5 px-3 text-xs font-semibold text-[#08162E] border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Design'}
                </button>
                <button
                  type="button"
                  onClick={() => onProceedToCheckout(buildCartItem())}
                  className="py-2.5 px-3 text-xs font-semibold text-[#1746C8] bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
