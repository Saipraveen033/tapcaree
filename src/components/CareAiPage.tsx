import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  Clock,
  FileText,
  MessageSquareText,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  Watch,
} from 'lucide-react';
import type { AiReportExplanation, AppView } from '../lib/types';

interface CareAiPageProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
}

type DoseStatus = 'pending' | 'taken' | 'snoozed' | 'skipped';

interface DemoDose {
  id: string;
  slot: 'Morning' | 'Afternoon' | 'Night';
  medicine: string;
  dosage: string;
  instruction: string;
  time: string;
  verifiedBy: string;
}

const INITIAL_DEMO_DOSES: DemoDose[] = [
  {
    id: 'dose-1',
    slot: 'Morning',
    medicine: 'Vitamin D3 (Cholecalciferol)',
    dosage: '1000 IU Capsule',
    instruction: 'After breakfast · Confirmed from sample prescription',
    time: '08:30 AM',
    verifiedBy: 'Patient-confirmed preview',
  },
  {
    id: 'dose-2',
    slot: 'Afternoon',
    medicine: 'Metformin ER (Example)',
    dosage: '500 mg Tablet',
    instruction: 'With lunch · Synced to watch preview',
    time: '01:30 PM',
    verifiedBy: 'Patient-confirmed preview',
  },
  {
    id: 'dose-3',
    slot: 'Night',
    medicine: 'Omega-3 Fish Oil (Example)',
    dosage: '1000 mg Softgel',
    instruction: 'After dinner · Refill in 12 days',
    time: '09:00 PM',
    verifiedBy: 'Patient-confirmed preview',
  },
];

const STARTER_PROMPTS = [
  'Explain my latest blood report',
  'What does HbA1c mean in simple language?',
  'Compare my previous and current lipid reports',
  'Summarize what to note from a discharge summary',
  'What questions should I ask my doctor?',
];

const DOC_TYPES = [
  'Blood test reports',
  'Prescriptions',
  'X-ray reports',
  'MRI reports',
  'CT scan reports',
  'Discharge summaries',
  'Previous medical records',
  'Insurance claim documents',
];

const TIMELINE_ITEMS = [
  {
    date: 'Sample · Day 1',
    title: 'Annual Blood Panel Uploaded',
    detail: 'PDF saved in vault; Care AI highlighted reference-range notes for doctor review.',
  },
  {
    date: 'Sample · Day 2',
    title: 'Doctor Visit & Prescription Logged',
    detail: 'Patient verified extracted dosage and meal timings before activating reminders.',
  },
  {
    date: 'Sample · Day 3',
    title: 'Reminder Schedule Synced to Watch',
    detail: 'Morning, afternoon, and night slots queued for gentle vibration prompts.',
  },
  {
    date: 'Sample · Day 4',
    title: 'Wearable Trend Snapshot Reviewed',
    detail: 'Resting heart-rate and sleep summaries prepared for patient-approved sharing.',
  },
];

const CARE_PLANS = [
  {
    name: 'Care AI Basic',
    price: 'Coming Soon',
    summary: 'Essential organization and reminders for individual health records.',
    features: [
      'Basic document organization',
      'Confirmed medication reminders',
      'Basic plain-language health summaries',
      'Emergency profile link management',
    ],
  },
  {
    name: 'Care AI Premium',
    price: 'Coming Soon',
    summary: 'Deeper insights, historical comparisons, and family coordination.',
    features: [
      'Advanced document understanding',
      'Historical report comparison view',
      'Enhanced health trend summaries',
      'Priority caregiver notification controls',
    ],
    featured: true,
  },
  {
    name: 'TapCare Family',
    price: 'Coming Soon',
    summary: 'Connected care tools for multi-generation households.',
    features: [
      'Multiple authorized family profiles',
      'Shared medication reminder alerts',
      'Coordinated emergency assistance',
      'Patient-controlled caregiver permissions',
    ],
  },
];

export function CareAiPage({ onNavigate }: CareAiPageProps) {
  // Interactive Medicine Reminder preview state
  const [doseStatuses, setDoseStatuses] = useState<Record<string, DoseStatus>>({
    'dose-1': 'pending',
    'dose-2': 'pending',
    'dose-3': 'pending',
  });
  const [activeSlot, setActiveSlot] = useState<'Morning' | 'Afternoon' | 'Night'>('Morning');

  // Interactive Report Analyzer state
  const [reportTitle, setReportTitle] = useState('Complete Blood Count (Sample)');
  const [reportText, setReportText] = useState('');
  const [fileInfo, setFileInfo] = useState<{ name: string; mime: string; base64: string } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [explanation, setExplanation] = useState<AiReportExplanation | null>(null);

  // Interactive AI Medical Document Chat state
  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; text: string; disclaimer?: string }[]
  >([
    {
      role: 'assistant',
      text: 'Hello, I am Care AI. Paste notes from a lab report or prescription above—or tap a question below—and I will explain medical terms clearly without diagnosing or prescribing.',
    },
  ]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setAnalysisError('Please attach a PDF or image under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base64 = reader.result.split(',')[1] || '';
        setFileInfo({ name: file.name, mime: file.type || 'application/octet-stream', base64 });
        setAnalysisError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim() && !fileInfo) {
      setAnalysisError('Paste report text or attach a PDF / image to analyze.');
      return;
    }
    setAnalyzing(true);
    setAnalysisError('');
    setExplanation(null);
    try {
      const resp = await fetch('/api/ai/explain-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: reportTitle.trim() || 'Uploaded Medical Report',
          category: 'Lab Report',
          reportText: reportText.trim() || undefined,
          fileMime: fileInfo?.mime,
          fileBase64: fileInfo?.base64,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAnalysisError(data.error || 'Could not analyze report right now.');
      } else {
        setExplanation(data.explanation as AiReportExplanation);
      }
    } catch {
      setAnalysisError('Unable to reach Care AI right now. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const sendChatQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || chatLoading) return;
    setChatError('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setChatLoading(true);
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          contextText: reportText.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setChatError(data.error || 'Care AI could not answer right now.');
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.answer, disclaimer: data.disclaimer },
        ]);
      }
    } catch {
      setChatError('Unable to reach Care AI service right now.');
    } finally {
      setChatLoading(false);
    }
  };

  const activeDose = INITIAL_DEMO_DOSES.find((d) => d.slot === activeSlot) || INITIAL_DEMO_DOSES[0];

  return (
    <div className="bg-white text-[#08162E]">
      {/* Hero */}
      <section
        className="text-white py-20 lg:py-24"
        style={{ background: 'linear-gradient(135deg, #08162E 0%, #102B66 56%, #1746C8 100%)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6990ED]">
              Care AI · Your Personal AI Healthcare Assistant
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Meet Care AI – Your Health Assistant.
            </h1>
            <p className="text-base sm:text-lg text-blue-100 leading-relaxed max-w-2xl">
              Care AI helps you understand your medical information, organize healthcare documents, manage prescriptions
              and stay consistent with your medication schedule.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#care-ai-analyzer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#2361F3] hover:bg-[#3772FF] text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Try Report Explanation <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate('watch')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Watch className="w-4 h-4" />
                See Watch Sync
              </button>
            </div>
            <p className="text-xs text-blue-200/85 max-w-xl leading-relaxed flex items-start gap-2 pt-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#6990ED]" />
              <span>
                Informational assistance only: Care AI does not diagnose diseases, prescribe medicines, or replace
                qualified healthcare professionals.
              </span>
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#2361F3] flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">Care AI Summary Preview</p>
                    <p className="text-xs text-blue-200">Illustrative workflow view</p>
                  </div>
                </div>
              </div>
              <div className="space-y-3 text-sm text-blue-50">
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#6990ED] mb-1">
                    Prescription Verified
                  </p>
                  <p>Morning dose confirmed after breakfast · Ready to sync with Smart Health Watch.</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#6990ED] mb-1">
                    Reference Range Check
                  </p>
                  <p>Care AI highlights values listed outside the lab&apos;s printed range for physician discussion.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* A & F: Interactive Medical Report Analysis + AI Document Chat */}
      <section id="care-ai-analyzer" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Report Analysis */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-2.5 mb-2">
              <FileText className="w-5 h-5 text-[#2361F3]" />
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1746C8]">Report Analysis</p>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#08162E] tracking-tight">
              Explain a lab report or prescription
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Attach a PDF/image or paste sample medical notes. Care AI summarizes key observations, flags reference
              ranges shown in the document, and prepares questions for your doctor.
            </p>

            <form onSubmit={handleAnalyze} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#08162E] mb-1.5">Document Title</label>
                <input
                  type="text"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  maxLength={160}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#08162E] mb-1.5">
                  Paste Report Text or Prescription Notes
                </label>
                <textarea
                  rows={4}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder="Example: Hemoglobin 11.4 g/dL (ref 12.0–15.5), Vitamin D 19 ng/mL (ref 30–100)..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#08162E] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#1746C8]" />
                  {fileInfo ? fileInfo.name : 'Attach PDF or Image'}
                  <input type="file" accept=".pdf,image/*" onChange={handleFileChange} className="hidden" />
                </label>
                <button
                  type="submit"
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? 'Analyzing...' : 'Analyze with Care AI'}
                </button>
              </div>
            </form>

            {analysisError && (
              <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {analysisError}
              </p>
            )}

            {explanation && (
              <div className="mt-6 pt-6 border-t border-slate-200 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#1746C8] uppercase tracking-wider mb-1">Plain Summary</p>
                  <p className="text-sm text-[#08162E] leading-relaxed">{explanation.summary}</p>
                </div>
                {explanation.keyFindings.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#08162E] mb-1.5">Key Observations</p>
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {explanation.keyFindings.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {explanation.questionsForDoctor.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#08162E] mb-1.5">Questions for Your Doctor</p>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                      {explanation.questionsForDoctor.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {explanation.disclaimer}
                </p>
              </div>
            )}
          </div>

          {/* AI Medical Document Chat */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <MessageSquareText className="w-5 h-5 text-[#2361F3]" />
                <h2 className="font-display text-xl font-bold text-[#08162E]">AI Medical Document Chat</h2>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Ask questions about uploaded notes, lab terminology, or discharge summaries.
              </p>
            </div>

            <div className="p-6 space-y-3 max-h-[340px] overflow-y-auto flex-1">
              {messages.map((m, idx) => (
                <div
                  key={`${m.role}-${idx}`}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#2361F3] text-white'
                        : 'bg-slate-100 text-[#08162E] border border-slate-200'
                    }`}
                  >
                    <p className="whitespace-pre-line">{m.text}</p>
                    {m.disclaimer && <p className="text-[11px] text-slate-500 mt-2">{m.disclaimer}</p>}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <p className="text-xs text-slate-500 italic">Care AI is preparing a plain-language answer...</p>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendChatQuestion(p)}
                  className="text-[11px] font-medium text-[#1746C8] bg-white border border-[#6990ED]/40 hover:border-[#2361F3] rounded-lg px-2.5 py-1.5 cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>

            {chatError && (
              <p className="mx-6 mb-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {chatError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChatQuestion(question);
              }}
              className="p-4 border-t border-slate-200 flex items-center gap-2.5 bg-white"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question about a medical report or term..."
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2361F3]/30"
              />
              <button
                type="submit"
                disabled={chatLoading}
                aria-label="Send question to Care AI"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#2361F3] hover:bg-[#1746C8] disabled:opacity-60 text-white shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* C: Smart Medicine Reminder Preview */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-sm font-medium text-[#1746C8]">Smart Medicine Reminders</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#08162E] tracking-tight">
              Prescription-verified schedules synced across phone and watch
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Patients verify extracted prescription instructions before any reminder is activated. Support for morning,
              afternoon, night, and custom schedules—with refill prompts, caregiver alerts with permission, and watch
              vibration sync.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-2">
              {(['Morning', 'Afternoon', 'Night'] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setActiveSlot(slot)}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    activeSlot === slot
                      ? 'bg-[#2361F3] text-white border-[#2361F3]'
                      : 'bg-white text-[#08162E] border-slate-200 hover:border-[#6990ED]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Preview only: displayed medication names and timings are illustrative demo records.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8 shadow-sm">
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1746C8] text-white flex items-center justify-center">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-mono text-xs text-[#1746C8] font-semibold uppercase tracking-wider">
                      TapCare Care AI · {activeDose.slot} Reminder
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#08162E]">
                      Good {activeDose.slot}! It&apos;s time for your scheduled medicine.
                    </h3>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-600 shrink-0 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {activeDose.time}
                </span>
              </div>

              <div className="py-5 space-y-2">
                <p className="text-base font-bold text-[#08162E]">{activeDose.medicine}</p>
                <p className="text-sm text-slate-700">Dosage: {activeDose.dosage}</p>
                <p className="text-xs text-slate-500">{activeDose.instruction}</p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDoseStatuses((s) => ({ ...s, [activeDose.id]: 'taken' }))}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    doseStatuses[activeDose.id] === 'taken'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#2361F3] hover:bg-[#1746C8] text-white'
                  }`}
                >
                  Taken
                </button>
                <button
                  type="button"
                  onClick={() => setDoseStatuses((s) => ({ ...s, [activeDose.id]: 'snoozed' }))}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    doseStatuses[activeDose.id] === 'snoozed'
                      ? 'bg-amber-50 border-amber-400 text-amber-800'
                      : 'bg-white border-slate-300 text-[#08162E] hover:bg-slate-100'
                  }`}
                >
                  Remind Later
                </button>
                <button
                  type="button"
                  onClick={() => setDoseStatuses((s) => ({ ...s, [activeDose.id]: 'skipped' }))}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    doseStatuses[activeDose.id] === 'skipped'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Skipped
                </button>
              </div>

              <p className="text-xs text-slate-600 mt-4 pt-4 border-t border-slate-200 flex items-center justify-between">
                <span>Status in Patient Portal</span>
                <span className="font-mono font-semibold uppercase text-[#1746C8]">
                  {doseStatuses[activeDose.id]}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* D & E: Document Management + Health History Timeline */}
      <section className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Medical Document Vault</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#08162E] tracking-tight mb-4">
              Every record organized in one secure space
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
              {DOC_TYPES.map((type) => (
                <div
                  key={type}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex items-center gap-2.5 text-sm font-medium text-[#08162E]"
                >
                  <Check className="w-4 h-4 text-[#2361F3] shrink-0" />
                  <span>{type}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#1746C8] mb-2">Health History Timeline</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#08162E] tracking-tight mb-6">
              Unified longitudinal view (preview)
            </h2>
            <div className="space-y-4">
              {TIMELINE_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3.5"
                >
                  <CalendarClock className="w-5 h-5 text-[#2361F3] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-mono text-[11px] text-[#1746C8] font-semibold">{item.date}</p>
                    <h3 className="font-display text-sm font-bold text-[#08162E] mt-0.5">{item.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Care AI Subscription Plans (Coming Soon) */}
      <section className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-medium text-[#1746C8] mb-2">Care AI Plans</p>
              <h2 className="font-display text-3xl font-bold text-[#08162E] tracking-tight">
                Planned digital service tiers
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Final pricing will be published prior to commercial launch. Register interest from the contact form.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CARE_PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-7 border flex flex-col justify-between ${
                  plan.featured ? 'border-[#2361F3] bg-blue-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <h3 className="font-display text-xl font-bold text-[#08162E]">{plan.name}</h3>
                  <p className="font-mono text-lg font-bold text-[#1746C8] mt-2">{plan.price}</p>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">{plan.summary}</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Activity className="w-4 h-4 text-[#2361F3] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('landing', 'contact')}
                  className="mt-7 w-full py-2.5 text-sm font-semibold text-white bg-[#2361F3] hover:bg-[#1746C8] rounded-lg transition-colors cursor-pointer"
                >
                  Request Early Access
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
