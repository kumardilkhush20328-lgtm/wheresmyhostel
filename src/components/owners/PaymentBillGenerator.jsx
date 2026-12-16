import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OWNER_OFFER_CONFIG, OWNER_PLANS } from '../../config/ownerOfferConfig';
import { CONTACT_INFO } from '../../data/mockData';
import {
  buildApplicantWhatsAppUrl,
  buildTeamWhatsAppUrl,
  calculateSubscriptionBill,
} from '../../utils/subscriptionHelpers';
import { sanitizeNumericInput } from '../../utils/formatters';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadPrintableBill({ bill, details, quoteRef }) {
  const issueDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const includeRows = bill.includes
    .map((item) => `<li style="margin:6px 0;color:#065f46;">&#10003; ${escapeHtml(item)}</li>`)
    .join('');
  const excludeRows = bill.excludes
    .map((item) => `<li style="margin:6px 0;color:#64748b;">&#10005; ${escapeHtml(item)}</li>`)
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>WheresMyHostel Payment Bill - ${escapeHtml(quoteRef)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 24px; line-height: 1.5; }
    .box { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 16px; padding: 24px; }
    .top { display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }
    h1 { font-size: 20px; margin: 0 0 4px; color: #059669; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; font-size: 13px; }
    th { background: #f8fafc; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { background: #ecfdf5; font-weight: 800; font-size: 15px; color: #065f46; }
    .note { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; font-size: 12px; margin-top: 16px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="top">
      <div>
        <h1>WheresMyHostel.com</h1>
        <div style="font-size:12px;color:#475569;">Subscription Cost Estimate &amp; Payment Bill</div>
      </div>
      <div style="text-align:right;font-size:12px;">
        <div><strong>Bill Ref:</strong> ${escapeHtml(quoteRef)}</div>
        <div><strong>Date:</strong> ${escapeHtml(issueDate)}</div>
        <div><strong>WhatsApp Desk:</strong> ${escapeHtml(OWNER_OFFER_CONFIG.whatsappDisplay)}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:16px;margin-top:16px;font-size:13px;">
      <div>
        <strong>Billed To:</strong><br/>
        Owner: ${escapeHtml(details.ownerName || 'Hostel / PG Owner')}<br/>
        Property: ${escapeHtml(details.hostelName || 'Your Hostel / PG')}<br/>
        Location: ${escapeHtml(details.city || 'India')}${details.nearestCollege ? ` (Near ${escapeHtml(details.nearestCollege)})` : ''}<br/>
        Phone/WhatsApp: ${escapeHtml(details.phone || 'Not provided')} • Beds: ${escapeHtml(details.totalSeats || '—')} Total
      </div>
      <div style="text-align:right;">
        <strong>Payment &amp; Authorisation:</strong><br/>
        WhatsApp Payment Desk (${escapeHtml(OWNER_OFFER_CONFIG.whatsappDisplay)})<br/>
        Subject to Document &amp; Payment Verification<br/>
        ${
          bill.perStudentCommissionInr > 0
            ? `Owner pays ₹${bill.perStudentCommissionInr.toLocaleString('en-IN')}/student on admission (Students pay ₹0)`
            : 'Pure Subscription • 0% Per-Student Commission (Students pay ₹0)'
        }
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th class="num">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(bill.plan.name)} Annual Plan (${escapeHtml(bill.plan.periodLabel)})</td>
          <td class="num">₹${bill.standardAnchorInr.toLocaleString('en-IN')}</td>
        </tr>
        ${
          bill.partnerSavingsInr > 0
            ? `<tr><td>Partner PGs / Hostels Year-1 Savings (First ${OWNER_OFFER_CONFIG.partnerTotalSpots} listings)</td><td class="num">- ₹${bill.partnerSavingsInr.toLocaleString('en-IN')}</td></tr>`
            : ''
        }
        <tr>
          <td>Per-Student Admission Brokerage (Paid by Owner on Admission • Free for Students)</td>
          <td class="num">${
            bill.perStudentCommissionInr > 0
              ? `₹${bill.perStudentCommissionInr.toLocaleString('en-IN')} / student (Owner)`
              : '₹0 (0% — Pure Subscription)'
          }</td>
        </tr>
        <tr>
          <td>${escapeHtml(OWNER_OFFER_CONFIG.gstNote)}</td>
          <td class="num">₹${bill.gstInr.toLocaleString('en-IN')}</td>
        </tr>
        <tr class="total">
          <td>Total Net Payable Amount</td>
          <td class="num">₹${bill.totalPayableInr.toLocaleString('en-IN')}</td>
        </tr>
      </tbody>
    </table>

    <div style="font-size:13px;">
      <strong>What Is Included in ${escapeHtml(bill.plan.name)}:</strong>
      <ul style="padding-left:18px;margin:8px 0;">${includeRows}</ul>
      ${excludeRows ? `<ul style="padding-left:18px;margin:8px 0;">${excludeRows}</ul>` : ''}
    </div>

    <div class="note">
      <strong>Onboarding &amp; Renewal Terms:</strong> ${escapeHtml(bill.renewalNote)}<br/>
      Steps: (1) Details Fill → (2) Document Verification → (3) Document Review → (4) Payment → (5) Payment Verification &amp; Authorisation.
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `WheresMyHostel-Bill-${quoteRef}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function PaymentBillGenerator({
  selectedPlan = 'Partner PGs / Hostels',
  onSelectPlan,
  prefillDetails = {},
  onApplyWithPlan,
  compact = false,
  adminMode = false,
  showToast,
}) {
  const [ownerName, setOwnerName] = useState(prefillDetails.ownerName || '');
  const [hostelName, setHostelName] = useState(prefillDetails.hostelName || '');
  const [city, setCity] = useState(prefillDetails.city || '');
  const [nearestCollege, setNearestCollege] = useState(prefillDetails.nearestCollege || '');
  const [totalSeats, setTotalSeats] = useState(
    prefillDetails.totalSeats ? String(prefillDetails.totalSeats) : '40'
  );
  const [phone, setPhone] = useState(prefillDetails.phone || '');
  const [localPlan, setLocalPlan] = useState(selectedPlan);
  const [quoteRef] = useState(() => `WMH-BILL-${String(Date.now()).slice(-6)}`);

  const activePlanInput = onSelectPlan ? selectedPlan : localPlan;
  const setPlanChoice = (planId) => {
    setLocalPlan(planId);
    if (onSelectPlan) onSelectPlan(planId);
  };

  const bill = calculateSubscriptionBill(activePlanInput);

  const effectiveDetails = {
    ownerName: ownerName || prefillDetails.ownerName || '',
    hostelName: hostelName || prefillDetails.hostelName || '',
    city: city || prefillDetails.city || '',
    nearestCollege: nearestCollege || prefillDetails.nearestCollege || '',
    totalSeats: totalSeats || prefillDetails.totalSeats || '40',
    phone: phone || prefillDetails.phone || '',
  };

  const ownerDigits = String(effectiveDetails.phone || '').replace(/\D/g, '');
  const whatsappUrl =
    adminMode && ownerDigits.length >= 10
      ? buildApplicantWhatsAppUrl({
          applicantPhone: effectiveDetails.phone,
          ownerName: effectiveDetails.ownerName,
          hostelName: effectiveDetails.hostelName,
          applicationId: quoteRef,
          planName: bill.plan.name,
          totalPayableInr: bill.totalPayableInr,
        })
      : buildTeamWhatsAppUrl({
          ownerName: effectiveDetails.ownerName,
          hostelName: effectiveDetails.hostelName,
          city: effectiveDetails.city,
          phone: effectiveDetails.phone,
          planName: bill.plan.name,
          totalPayableInr: bill.totalPayableInr,
        });

  const handleDownload = () => {
    downloadPrintableBill({ bill, details: effectiveDetails, quoteRef });
    if (showToast) {
      showToast(`Bill receipt ${quoteRef} downloaded!`);
    }
  };

  return (
    <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-elevated space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
            <ReceiptText className="w-3.5 h-3.5 text-emerald-600" />
            <span>Payment Bill Generator • Zero Hidden Charges</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            Calculate Your Exact Payable Bill &amp; Plan Inclusions
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Apna plan aur hostel details select karein — bill amount, GST, included features aur
            WhatsApp payment breakdown turant dekhein.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {OWNER_PLANS.map((plan) => {
            const active = bill.plan.id === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setPlanChoice(plan.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                }`}
              >
                {plan.name} (₹{plan.priceInr.toLocaleString('en-IN')})
              </button>
            );
          })}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'} gap-6 items-start`}>
        {/* Left: Owner & Hostel Bill Details */}
        <div className="lg:col-span-5 space-y-4 bg-slate-50 border border-slate-200/80 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Bill Details (Customize for Receipt)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <div>
              <label
                htmlFor="bill-owner-name"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Owner Name
              </label>
              <input
                id="bill-owner-name"
                type="text"
                value={effectiveDetails.ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bill-hostel-name"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Hostel / PG Name
              </label>
              <input
                id="bill-hostel-name"
                type="text"
                value={effectiveDetails.hostelName}
                onChange={(e) => setHostelName(e.target.value)}
                placeholder="e.g. Vidya Residency Boys Hostel"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bill-city"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  City
                </label>
                <input
                  id="bill-city"
                  type="text"
                  value={effectiveDetails.city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Kota"
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bill-seats"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  Total Beds (Info)
                </label>
                <input
                  id="bill-seats"
                  type="text"
                  inputMode="numeric"
                  value={effectiveDetails.totalSeats}
                  onChange={(e) => setTotalSeats(sanitizeNumericInput(e.target.value))}
                  placeholder="40"
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="bill-college"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Nearest College / Coaching
              </label>
              <input
                id="bill-college"
                type="text"
                value={effectiveDetails.nearestCollege}
                onChange={(e) => setNearestCollege(e.target.value)}
                placeholder="e.g. Allen, DU North Campus"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bill-phone"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Owner Phone / WhatsApp
              </label>
              <input
                id="bill-phone"
                type="tel"
                value={effectiveDetails.phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98XXXXXXXX"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs sm:text-sm text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 leading-relaxed">
            <strong>Zero Fees for Students:</strong> Students ko website par ₹1 bhi nahi dena
            padta (<strong>₹0 Student Fee</strong>). <strong>Free Listing (₹0)</strong> par
            confirmed admission par <strong>Owner ₹1,000/student brokerage</strong> pay karta hai;{' '}
            <strong>Partner PGs / Hostels (₹999)</strong> aur{' '}
            <strong>Standard (₹5,999)</strong> 100% subscription-based hain — <strong>0% brokerage &amp; 0% commission</strong>!
          </div>
        </div>

        {/* Right: Itemized Payment Bill & Included Features */}
        <div className="lg:col-span-7 border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <div className="bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-bold">
                {CONTACT_INFO.brandName} • Payment Bill Summary
              </div>
              <div className="font-display text-lg font-extrabold">
                {bill.plan.name} ({bill.plan.priceLabel})
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-300 tabular-nums">
              <div>Ref: {quoteRef}</div>
              <div>WhatsApp Desk: {OWNER_OFFER_CONFIG.whatsappDisplay}</div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Billing To Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Billed To</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {effectiveDetails.ownerName || 'Hostel / PG Owner'}
                </div>
                <div className="text-slate-600">
                  {effectiveDetails.hostelName || 'Hostel / PG Property'}{' '}
                  {effectiveDetails.city ? `• ${effectiveDetails.city}` : ''}
                </div>
                <div className="text-slate-500">
                  {effectiveDetails.phone || 'Phone / WhatsApp pending'} •{' '}
                  {effectiveDetails.totalSeats || '—'} beds
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[10px] font-bold uppercase text-slate-600">
                  Payment &amp; Authorisation Mode
                </div>
                <div className="font-bold text-emerald-700 mt-0.5">
                  WhatsApp Payment Desk
                </div>
                <div className="text-slate-600">{OWNER_OFFER_CONFIG.whatsappDisplay}</div>
                <div className="text-slate-600">Payment Verification &amp; Authorisation Required</div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="border-b border-slate-200 text-slate-600 text-[11px] uppercase">
                  <tr>
                    <th className="py-2 text-left font-bold">Bill Item</th>
                    <th className="py-2 text-right font-bold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 text-slate-700">
                      {bill.plan.name} Annual Listing ({bill.plan.periodLabel})
                    </td>
                    <td className="py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                      ₹{bill.standardAnchorInr.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  {bill.partnerSavingsInr > 0 && (
                    <tr>
                      <td className="py-2.5 text-emerald-700 font-medium">
                        Partner PGs / Hostels Year-1 Savings (First {OWNER_OFFER_CONFIG.partnerTotalSpots} listings)
                      </td>
                      <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                        - ₹{bill.partnerSavingsInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-2.5 text-slate-600">
                      Per-Student Admission Brokerage (Always ₹0 for Students)
                    </td>
                    <td
                      className={`py-2.5 text-right font-semibold tabular-nums ${
                        bill.perStudentCommissionInr > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {bill.perStudentCommissionInr > 0
                        ? `₹${bill.perStudentCommissionInr.toLocaleString('en-IN')} / student (Owner Pays)`
                        : '₹0 (0% — Pure Subscription)'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-slate-600">{OWNER_OFFER_CONFIG.gstNote}</td>
                    <td className="py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                      ₹{bill.gstInr.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/80">
                    <td className="py-3 px-2 font-extrabold text-slate-900 rounded-l-xl">
                      Total Payable Amount
                    </td>
                    <td className="py-3 px-2 text-right font-display text-lg sm:text-xl font-extrabold text-emerald-700 tabular-nums rounded-r-xl">
                      ₹{bill.totalPayableInr.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Included Benefits */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-extrabold text-slate-900">
                What Is Included in {bill.plan.name}:
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {bill.includes.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
                {bill.excludes.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-slate-400">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {bill.renewalNote && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2 mt-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{bill.renewalNote}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {onApplyWithPlan && (
                <button
                  type="button"
                  onClick={() => onApplyWithPlan(bill.plan.id, effectiveDetails)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-xs transition shadow-sm"
                >
                  <span>Apply With {bill.plan.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>
                  {adminMode && ownerDigits.length >= 10
                    ? 'Send Bill to Owner on WhatsApp'
                    : 'Send Bill on WhatsApp'}
                </span>
              </a>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Bill</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
