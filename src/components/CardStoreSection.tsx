import { Check, SlidersHorizontal, ShoppingBag } from 'lucide-react';
import { formatInr } from '../lib/constants';
import type { CardFinish, CardProduct, CardTier } from '../lib/types';
import { ExampleSmartCard } from './ExampleSmartCard';

interface CardStoreSectionProps {
  products: CardProduct[];
  onAddToCart: (product: CardProduct) => void;
  onCustomize: (tier: CardTier) => void;
  standalone?: boolean;
}

const TIER_EXAMPLE_CARDS: Record<
  string,
  {
    patientName: string;
    tapCareId: string;
    bloodGroup: string;
    emergencyContact: string;
    tierLabel: string;
    primaryColor: string;
    accentColor: string;
    finish: CardFinish;
    surfaceTheme: 'light' | 'dark';
    backdropClass: string;
  }
> = {
  standard: {
    patientName: 'Ananya Verma',
    tapCareId: 'TC-STD-4821',
    bloodGroup: 'B+',
    emergencyContact: '+91 98204 51120',
    tierLabel: 'Standard · PVC',
    primaryColor: '#FFFFFF',
    accentColor: '#E6EEFC',
    finish: 'matte',
    surfaceTheme: 'light',
    backdropClass: 'bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50/70',
  },
  plus: {
    patientName: 'Rohan Kulkarni',
    tapCareId: 'TC-PLS-7304',
    bloodGroup: 'O+',
    emergencyContact: '+91 99102 34890',
    tierLabel: 'Plus · Satin',
    primaryColor: '#1746C8',
    accentColor: '#3772FF',
    finish: 'satin',
    surfaceTheme: 'dark',
    backdropClass: 'bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50/70',
  },
  premium: {
    patientName: 'Meera Nair',
    tapCareId: 'TC-PRM-9012',
    bloodGroup: 'A+',
    emergencyContact: '+91 98450 77612',
    tierLabel: 'Premium · Metal',
    primaryColor: '#08162E',
    accentColor: '#1746C8',
    finish: 'brushed-metal',
    surfaceTheme: 'dark',
    backdropClass: 'bg-gradient-to-br from-slate-200/70 via-slate-100 to-blue-100/60',
  },
};

export function CardStoreSection({
  products,
  onAddToCart,
  onCustomize,
  standalone = false,
}: CardStoreSectionProps) {
  const visible = products.filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <section id="smart-cards" className={`${standalone ? 'py-16 lg:py-20' : 'py-20 lg:py-24'} bg-slate-50`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-sm font-medium text-[#1746C8] mb-2">Smart NFC Medical Cards</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              Choose your physical medical identity
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            Every TapCare card pairs a tap-ready NFC chip with a privacy-first QR code. Preview the example cards below
            and flip any card to inspect both sides.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {visible.map((product) => {
            const example = TIER_EXAMPLE_CARDS[product.slug] || TIER_EXAMPLE_CARDS.plus;
            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-[#6990ED] transition-colors"
              >
                <div className={`${example.backdropClass} px-5 pt-7 pb-6 sm:px-6 border-b border-slate-100`}>
                  <ExampleSmartCard
                    patientName={example.patientName}
                    tapCareId={example.tapCareId}
                    bloodGroup={example.bloodGroup}
                    emergencyContact={example.emergencyContact}
                    tierLabel={example.tierLabel}
                    primaryColor={example.primaryColor}
                    accentColor={example.accentColor}
                    finish={example.finish}
                    surfaceTheme={example.surfaceTheme}
                  />
                  <p className="text-[11px] text-slate-500 text-center mt-3">
                    Example {product.name} design · Click card to flip front / back
                  </p>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-xl font-bold text-[#08162E]">{product.name}</h3>
                    <p className="font-display text-2xl font-bold text-[#1746C8] tabular-nums shrink-0">
                      {formatInr(product.priceInr)}
                    </p>
                  </div>

                  <p className="text-xs text-slate-500 mt-1">
                    {product.material} · {product.dispatchEstimate}
                  </p>

                  <p className="text-sm text-slate-600 mt-4 leading-relaxed">{product.description}</p>

                  <ul className="mt-5 space-y-2 text-sm text-slate-700 flex-1">
                    {product.features.slice(0, 5).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="text-xs text-slate-500 mt-5 pt-4 border-t border-slate-100">
                    {product.nfcEnabled ? 'NFC enabled' : 'No NFC'} · {product.qrEnabled ? 'QR enabled' : 'No QR'} ·{' '}
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => onCustomize(product.slug)}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-[#08162E] border border-slate-300 hover:border-[#2361F3] hover:text-[#1746C8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Customize 3D
                    </button>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onAddToCart(product)}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Add to Bag
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Clean comparison table */}
        <div className="mt-14 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-lg font-bold text-[#08162E]">Compare Smart Card Specifications</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="px-6 py-3 font-medium">Specification</th>
                  {visible.map((p) => (
                    <th key={p.id} className="px-6 py-3 font-semibold text-[#08162E]">
                      {p.name} ({formatInr(p.priceInr)})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="px-6 py-3.5 font-medium text-[#08162E]">Card Material</td>
                  {visible.map((p) => (
                    <td key={p.id} className="px-6 py-3.5">{p.material}</td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-medium text-[#08162E]">NFC &amp; QR Access</td>
                  {visible.map((p) => (
                    <td key={p.id} className="px-6 py-3.5">
                      {p.nfcEnabled ? 'NFC Chip' : '—'} + {p.qrEnabled ? 'Privacy-First QR' : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-medium text-[#08162E]">Dispatch Timeline</td>
                  {visible.map((p) => (
                    <td key={p.id} className="px-6 py-3.5">{p.dispatchEstimate}</td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-medium text-[#08162E]">Personalization</td>
                  {visible.map((p) => (
                    <td key={p.id} className="px-6 py-3.5">Name, TapCare ID, Blood Group, Emergency Contact</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
