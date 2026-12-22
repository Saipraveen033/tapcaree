import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, LogOut, Plus, Settings, ShieldCheck, Users } from 'lucide-react';
import type { UserAccount } from '../lib/types';

interface HospitalDashboardProps {
  userAccount: UserAccount;
  onSignOut: () => void;
  onViewPricing: () => void;
}

const DEPT_TRAFFIC = [
  { month: 'Jul', records: 310 },
  { month: 'Aug', records: 390 },
  { month: 'Sep', records: 445 },
  { month: 'Oct', records: 512 },
  { month: 'Nov', records: 604 },
  { month: 'Dec', records: 688 },
];

export function HospitalDashboard({ userAccount, onSignOut, onViewPricing }: HospitalDashboardProps) {
  const [departments, setDepartments] = useState([
    { name: 'Emergency & Trauma', doctors: 14, active: true },
    { name: 'Cardiology', doctors: 9, active: true },
    { name: 'General Medicine', doctors: 18, active: true },
    { name: 'Pediatrics', doctors: 7, active: true },
  ]);
  const [newDept, setNewDept] = useState('');

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDept.trim()) return;
    setDepartments((prev) => [...prev, { name: newDept.trim(), doctors: 0, active: true }]);
    setNewDept('');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1746C8] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#1746C8]">Hospital Management Portal</p>
              <h1 className="font-display text-2xl font-bold text-[#08162E]">{userAccount.displayName}</h1>
              <p className="text-xs font-mono text-slate-500">{userAccount.tapCareId} · Enterprise Network Preview</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onViewPricing}
              className="px-4 py-2 text-xs font-semibold text-[#1746C8] bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
            >
              Hospital Plans
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:text-red-600 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Registered Patients', value: '2,480', icon: Users },
            { label: 'Authorized Doctors', value: '48', icon: ShieldCheck },
            { label: 'Departments', value: String(departments.length), icon: Building2 },
            { label: 'Integration Status', value: 'Ready', icon: Settings },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <Icon className="w-4 h-4 text-[#2361F3]" />
                </div>
                <p className="font-display text-2xl font-bold text-[#08162E] tabular-nums mt-2">{kpi.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#08162E]">Departments</h2>
            <form onSubmit={handleAddDept} className="flex gap-2">
              <input
                type="text"
                placeholder="Add department name"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#2361F3] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>
            <div className="divide-y divide-slate-100">
              {departments.map((d) => (
                <div key={d.name} className="py-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-[#08162E]">{d.name}</span>
                  <span className="text-xs text-slate-500 tabular-nums">{d.doctors} doctors</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Sample hospital metrics displayed in development preview. Contact sales for full EHR/HL7 multi-site
              provisioning.
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[#08162E] mb-4">Active Digital Records Volume</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={DEPT_TRAFFIC}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="records" stroke="#2361F3" fill="#2361F3" fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
