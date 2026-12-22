import { ArrowRight, Building2, CheckCircle2, ClipboardCheck, FileCheck2, ReceiptText, ShieldCheck, Stethoscope, Wallet } from 'lucide-react';
import { INSURANCE_CLAIMS_VIDEO } from '../lib/constants';

const CASHLESS_STEPS = [
  {
    num: '01',
    title: 'Network hospital',
    detail: 'Choose a hospital empanelled under your insurer’s approved network.',
    Icon: Building2,
  },
  {
    num: '02',
    title: 'Insurance verification',
    detail: 'Share policy details and patient identity at the hospital TPA desk.',
    Icon: ShieldCheck,
  },
  {
    num: '03',
    title: 'Pre-authorization',
    detail: 'Hospital submits an initial treatment estimate to the insurer for approval.',
    Icon: ClipboardCheck,
  },
  {
    num: '04',
    title: 'Treatment',
    detail: 'Proceed with approved medical care while keeping policy terms in view.',
    Icon: Stethoscope,
  },
  {
    num: '05',
    title: 'Final bill review',
    detail: 'Insurer reviews the discharge summary and itemized final hospital bill.',
    Icon: FileCheck2,
  },
  {
    num: '06',
    title: 'Insurer settlement',
    detail: 'Eligible expenses are settled directly between the insurer and hospital.',
    Icon: CheckCircle2,
  },
];

const REIMBURSEMENT_STEPS = [
  {
    num: '01',
    title: 'Medical treatment',
    detail: 'Receive care at a registered hospital—network or non-network.',
    Icon: Stethoscope,
  },
  {
    num: '02',
    title: 'Hospital bill payment',
    detail: 'Patient pays the eligible hospital and pharmacy bills directly upfront.',
    Icon: Wallet,
  },
  {
    num: '03',
    title: 'Medical document collection',
    detail: 'Gather itemized bills, receipts, lab reports, prescriptions, and discharge summary.',
    Icon: ReceiptText,
  },
  {
    num: '04',
    title: 'Claim documentation',
    detail: 'Complete the claim form and submit all required records within the policy window.',
    Icon: ClipboardCheck,
  },
  {
    num: '05',
    title: 'Insurance assessment',
    detail: 'Insurer verifies policy eligibility, exclusions, and submitted medical records.',
    Icon: ShieldCheck,
  },
  {
    num: '06',
    title: 'Eligible reimbursement',
    detail: 'Approved claim amount is reimbursed to the policyholder’s bank account.',
    Icon: CheckCircle2,
  },
];

const COMPARISON_ROWS = [
  {
    factor: 'Hospital choice',
    cashless: 'Empanelled network hospitals only',
    reimbursement: 'Any registered hospital (network or non-network)',
  },
  {
    factor: 'Upfront payment',
    cashless: 'Minimal; patient pays non-payable items or co-pay if applicable',
    reimbursement: 'Patient pays the hospital bill first before claiming',
  },
  {
    factor: 'Pre-authorization',
    cashless: 'Required prior to planned care or within insurer emergency window',
    reimbursement: 'Not required upfront; inform insurer as per policy terms',
  },
  {
    factor: 'Paperwork & submission',
    cashless: 'Coordinated mainly by the hospital insurance / TPA desk',
    reimbursement: 'Policyholder collects bills, reports, and submits claim packet',
  },
  {
    factor: 'Settlement flow',
    cashless: 'Direct settlement between insurer and network hospital',
    reimbursement: 'Assessed and reimbursed directly to the policyholder',
  },
  {
    factor: 'Best suited for',
    cashless: 'Planned procedures and emergencies at network hospitals',
    reimbursement: 'Non-network hospitals or urgent cases without pre-authorization',
  },
];

export function InsuranceClaimsSection() {
  return (
    <section
      id="insurance-claims"
      className="relative overflow-hidden py-20 lg:py-24 bg-[#08162E] border-t border-white/10"
    >
      {/* Full-bleed looping background video */}
      <video
        src={INSURANCE_CLAIMS_VIDEO}
        autoPlay
        loop
        muted
        playsInline
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />

      {/* TapCare blue-navy readability scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(135deg, rgba(8, 22, 46, 0.68) 0%, rgba(23, 70, 200, 0.45) 52%, rgba(8, 22, 46, 0.66) 100%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-sm font-medium text-[#BFD3FF] drop-shadow-sm mb-2">Insurance Claims Guide</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white drop-shadow-sm tracking-tight">
              Two Types of Insurance Claims
            </h2>
          </div>
          <p className="text-sm text-white/90 drop-shadow-sm max-w-md leading-relaxed">
            Understand how cashless and reimbursement workflows operate so you can keep your medical identity and
            documents organized before care moments arrive.
          </p>
        </div>

        {/* Two Premium Comparison Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {/* CARD 1: CASHLESS CLAIM */}
          <article className="tc-hover-card rounded-2xl overflow-hidden border border-white/30 bg-white/95 backdrop-blur-md shadow-[0_24px_48px_-20px_rgba(8,22,46,0.45)] flex flex-col">
            <div
              className="p-7 sm:p-8 text-white"
              style={{
                background: 'linear-gradient(135deg, #08162E 0%, #1746C8 56%, #2361F3 100%)',
              }}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#6990ED]">Card 01 · Direct Settlement</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1.5">
                    Cashless Claim
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-white/12 border border-white/20 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
              </div>
              <p className="text-sm text-blue-50/95 leading-relaxed">
                Cashless health insurance allows eligible treatment expenses to be settled directly between the insurer
                and a network hospital, subject to policy terms and authorization.
              </p>
            </div>

            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
              <ol className="space-y-4">
                {CASHLESS_STEPS.map((step, idx) => {
                  const Icon = step.Icon;
                  return (
                    <li key={step.num} className="tc-step-row flex items-start gap-4">
                      <div className="relative flex flex-col items-center shrink-0">
                        <span className="w-8 h-8 rounded-lg bg-blue-50 border border-[#6990ED]/40 text-[#1746C8] font-mono text-xs font-semibold flex items-center justify-center">
                          {step.num}
                        </span>
                        {idx < CASHLESS_STEPS.length - 1 && (
                          <span className="w-px h-5 bg-slate-200 mt-1" aria-hidden="true" />
                        )}
                      </div>
                      <div className="pt-0.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-[#2361F3] shrink-0" />
                          <h4 className="font-display text-sm font-bold text-[#08162E]">{step.title}</h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-600">
                <span className="font-medium text-[#08162E]">Settlement path</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1746C8]">
                  Insurer <ArrowRight className="w-3.5 h-3.5" /> Network Hospital
                </span>
              </div>
            </div>
          </article>

          {/* CARD 2: REIMBURSEMENT CLAIM */}
          <article className="tc-hover-card rounded-2xl overflow-hidden border border-white/30 bg-white/95 backdrop-blur-md shadow-[0_24px_48px_-20px_rgba(8,22,46,0.45)] flex flex-col">
            <div className="p-7 sm:p-8 bg-slate-50 border-b border-slate-200 border-t-4 border-t-[#3772FF]">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1746C8]">Card 02 · Pay &amp; Claim</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#08162E] tracking-tight mt-1.5">
                    Reimbursement Claim
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <ReceiptText className="w-5 h-5 text-[#1746C8]" />
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Reimbursement allows patients to pay for eligible medical expenses first and subsequently submit the
                required documents to their insurance provider for assessment.
              </p>
            </div>

            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
              <ol className="space-y-4">
                {REIMBURSEMENT_STEPS.map((step, idx) => {
                  const Icon = step.Icon;
                  return (
                    <li key={step.num} className="tc-step-row flex items-start gap-4">
                      <div className="relative flex flex-col items-center shrink-0">
                        <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-[#08162E] font-mono text-xs font-semibold flex items-center justify-center">
                          {step.num}
                        </span>
                        {idx < REIMBURSEMENT_STEPS.length - 1 && (
                          <span className="w-px h-5 bg-slate-200 mt-1" aria-hidden="true" />
                        )}
                      </div>
                      <div className="pt-0.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-[#1746C8] shrink-0" />
                          <h4 className="font-display text-sm font-bold text-[#08162E]">{step.title}</h4>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-600">
                <span className="font-medium text-[#08162E]">Settlement path</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#08162E]">
                  Insurer <ArrowRight className="w-3.5 h-3.5 text-[#2361F3]" /> Policyholder
                </span>
              </div>
            </div>
          </article>
        </div>

        {/* Comparison Section Explaining the Differences */}
        <div className="mt-14 bg-white/95 backdrop-blur-md border border-white/30 rounded-2xl overflow-hidden shadow-[0_24px_48px_-20px_rgba(8,22,46,0.45)]">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/90">
            <div>
              <h3 className="font-display text-xl font-bold text-[#08162E]">
                Cashless vs. Reimbursement: Key Differences
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                A side-by-side overview of how hospital access, payment timing, and documentation differ between both
                claim options.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="px-6 py-3.5 font-semibold text-[#08162E] w-[24%]">Difference</th>
                  <th className="px-6 py-3.5 font-semibold text-[#1746C8] w-[38%]">Cashless Claim</th>
                  <th className="px-6 py-3.5 font-semibold text-[#08162E] w-[38%]">Reimbursement Claim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 bg-white text-slate-700">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.factor} className="align-top transition-colors duration-200 hover:bg-blue-50/50">
                    <td className="px-6 py-4 font-semibold text-[#08162E]">{row.factor}</td>
                    <td className="px-6 py-4 leading-relaxed">{row.cashless}</td>
                    <td className="px-6 py-4 leading-relaxed">{row.reimbursement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50">
            <p className="text-xs text-slate-500 leading-relaxed">
              Note: Claim eligibility, approval timelines, and payable amounts depend strictly on your insurer&apos;s
              policy terms, waiting periods, and exclusions. TapCare helps you keep medical documents and identity
              organized for faster reference—it does not issue or adjudicate insurance claims.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
