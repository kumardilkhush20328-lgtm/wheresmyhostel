import React from 'react';
import { ShieldCheck, Sparkles, CheckCircle2, Users } from 'lucide-react';
import { assetUrl } from '../../utils/formatters';

export default function HeroGraphic({ totalVerifiedCount }) {
  return (
    <div className="relative mx-auto max-w-lg lg:max-w-none">
      {/* Main Pure White Architectural Frame */}
      <div className="relative rounded-3xl bg-white border border-slate-200 p-3 shadow-elevated">
        <div className="relative rounded-2xl overflow-hidden bg-slate-50 aspect-[4/3]">
          <img
            src={assetUrl('images/hero-student-living.jpg')}
            alt="Modern verified student hostel living space on wheresmyhostel.com"
            width="800"
            height="600"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/20 via-transparent to-transparent pointer-events-none" />
        </div>

        {/* Floating Top-Left KYC Trust Pill */}
        <div className="hidden sm:flex items-center gap-2.5 absolute -top-4 -left-4 bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 shadow-card">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900 leading-tight">
              Govt ID & PAN Checked
            </div>
            <div className="text-[11px] text-slate-500">Every owner verified</div>
          </div>
        </div>

        {/* Floating Bottom-Right Live Seats & Team Assisted Card */}
        <div className="hidden sm:flex items-center gap-3 absolute -bottom-5 -right-3 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-card">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                {totalVerifiedCount} Live Verified Properties
              </span>
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
              <Sparkles className="w-3 h-3" />
              <span>Team Assisted • ₹1,000/student on admission</span>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mobile Summary Strip */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:hidden">
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-soft">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800">100% KYC Owners</span>
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-soft">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800">Team Assisted</span>
        </div>
      </div>
    </div>
  );
}
