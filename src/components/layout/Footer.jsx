import React from 'react';
import { ShieldCheck, Mail, Phone, MapPin } from 'lucide-react';
import BrandLogo from '../../assets/illustrations/BrandLogo';
import { CONTACT_INFO } from '../../data/mockData';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer({
  onNavigate,
  onOpenOwnerAuth,
  onOpenFeedback,
  onOpenLegal,
}) {
  return (
    <footer className="bg-slate-50 border-t border-slate-200 mt-20 pt-14 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-slate-200">
          <div className="md:col-span-2 space-y-4">
            <BrandLogo />
            <p className="text-slate-600 text-sm max-w-md leading-relaxed">
              India’s student accommodation discovery platform connecting college students with
              KYC-verified Hostel &amp; PG properties through our admission team. 100% free for
              students (₹0 student fee), transparent room vs. mess options, and clear separate
              electricity billing.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>₹0 For Students • Team-Assisted Admissions</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-slate-900 font-bold text-xs uppercase tracking-wider mb-4">
              Explore &amp; Partners
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <a
                  href="/explore"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('explore');
                  }}
                  className="hover:text-emerald-700 transition inline-block"
                >
                  Search PGs by College Name
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="hover:text-emerald-700 transition"
                >
                  Share Feedback / Report Issue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenLegal}
                  className="hover:text-emerald-700 transition text-left"
                >
                  DPDP Privacy Notice &amp; Grievance Officer
                </button>
              </li>
              <li className="pt-2 border-t border-slate-200">
                <a
                  href="/for-owners"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('for-owners');
                  }}
                  className="hover:text-emerald-700 transition font-bold text-slate-800 inline-block"
                >
                  For Hostel Owners (Separate Owner Platform →)
                </a>
              </li>
              <li>
                <a
                  href="/owner"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenOwnerAuth();
                  }}
                  className="hover:text-emerald-700 transition text-xs font-semibold text-emerald-700 inline-block"
                >
                  Hostel Owner Portal Login
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-slate-900 font-bold text-xs uppercase tracking-wider mb-4">
              Contact &amp; Helpdesk
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <a
                  href={`mailto:${CONTACT_INFO.email}`}
                  className="flex items-center gap-2 hover:text-emerald-700 transition"
                >
                  <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{CONTACT_INFO.email}</span>
                </a>
              </li>
              <li>
                <a
                  href={CONTACT_INFO.phoneHref}
                  className="flex items-center gap-2 hover:text-emerald-700 transition"
                >
                  <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{CONTACT_INFO.phoneDisplay}</span>
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Pan-India Student Housing Network</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-3">
          <p>© {CURRENT_YEAR} {CONTACT_INFO.domain}. Built for Indian Students.</p>
          <p>
            DPDP Grievance Officer: {CONTACT_INFO.email} • {CONTACT_INFO.phoneDisplay}
          </p>
        </div>
      </div>
    </footer>
  );
}
