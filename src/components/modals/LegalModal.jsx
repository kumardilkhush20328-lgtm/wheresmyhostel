import React from 'react';
import { ShieldCheck, Lock, X, UserCheck, Database, AlertTriangle, Mail, Phone } from 'lucide-react';
import { CONTACT_INFO, DPDP_INFO } from '../../data/mockData';

export default function LegalModal({ onClose, currentUser, onGoToDataRights }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-elevated my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                DPDP Act 2023 Privacy Notice, KYC & Grievance Policy
              </h2>
              <p className="text-xs text-slate-500">
                {CONTACT_INFO.domain} • {DPDP_INFO.actName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900"
            aria-label="Close privacy notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-emerald-600" />
              <span>1. Itemized Personal Data & Specific Purposes (Section 5 / Rule 3)</span>
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
              <li>
                <strong>Students:</strong> Name, email, mobile number, optional college name, saved
                favourites, and enquiry details — processed solely to authenticate your account and
                coordinate your hostel visits and seat admissions via WheresMyHostel’s team.
              </li>
              <li>
                <strong>Hostel Owners / Managers:</strong> Name, email, phone/WhatsApp, property
                details, Residence Certificate (Photo + PDF), and 1 Government ID PDF (masked ID
                number) — processed solely for Admin-only KYC verification and publishing verified
                listings.
              </li>
              <li>
                <strong>Support & Feedback:</strong> Name, optional/contact email, city, and message
                — used solely to resolve helpdesk enquiries or DPDP grievances.
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>2. Your DPDP Rights: Access, Correction, Consent Withdrawal & Erasure</span>
            </h3>
            <p>
              Consent is always <strong>free, specific, unbundled, and opt-in</strong>. You may at
              any time access and export your personal data (JSON), correct inaccurate details,
              withdraw KYC/processing consent, or permanently erase your account and personal records
              directly from your <strong>Student Portal</strong> or <strong>Owner Portal</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>3. Security Safeguards, Retention & Breach Duty (Rules 6 & 7)</span>
            </h3>
            <p>
              Owner KYC PDFs and photos are strictly restricted to authorized Platform Admins and
              never displayed publicly. Raw KYC files are purged upon retention audits or owner
              consent withdrawal. {DPDP_INFO.auditLogRetention}. In the event of any personal data
              breach, notification is issued {DPDP_INFO.breachNoticeWindow}.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>4. Age Eligibility & Zero Tracking (Section 9 / Rule 10)</span>
            </h3>
            <p>
              Accounts are intended for individuals aged 18+ (or students registering with parent/guardian
              involvement). {CONTACT_INFO.domain} performs <strong>zero behavioral monitoring</strong>{' '}
              or third-party targeted advertising, protects student/owner contact privacy, and applies a{' '}
              <strong>₹1,000 per-student admission assistance fee</strong> only upon confirmed admission.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
            <h3 className="font-bold text-slate-900">
              5. Grievance Redressal Officer & DPBI Escalation (Section 13)
            </h3>
            <p className="text-xs sm:text-sm text-slate-700">
              <strong>{DPDP_INFO.grievanceOfficerTitle}</strong> — {DPDP_INFO.grievanceTimeline}.
              If a grievance remains unresolved, you may escalate to the{' '}
              <strong>{DPDP_INFO.boardName}</strong>.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-emerald-800">
              <a
                href={`mailto:${DPDP_INFO.grievanceOfficerEmail}`}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{DPDP_INFO.grievanceOfficerEmail}</span>
              </a>
              <a
                href={CONTACT_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{DPDP_INFO.grievanceOfficerPhone}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {currentUser && currentUser.role !== 'admin' && onGoToDataRights && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToDataRights();
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
            >
              Manage My DPDP Data Rights
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs transition"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
}
