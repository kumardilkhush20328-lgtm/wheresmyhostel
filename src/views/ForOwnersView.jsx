import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  IndianRupee,
  Mail,
  MessageCircle,
  Phone,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  OWNER_OFFER_CONFIG,
  OWNER_PLANS,
  PAID_PLAN_INCLUSIONS,
  getOwnerFaqs,
} from '../config/ownerOfferConfig';
import { CONTACT_INFO } from '../data/mockData';
import PaymentBillGenerator from '../components/owners/PaymentBillGenerator';
import { sanitizeNumericInput } from '../utils/formatters';
import { loadStoredState, saveStoredState } from '../utils/storage';
import {
  buildTeamWhatsAppUrl,
  calculateSubscriptionBill,
  serializeSubscriptionPayload,
} from '../utils/subscriptionHelpers';

const PROBLEM_POINTS = [
  {
    icon: Clock,
    title: 'Empty seats cost money every month',
    description:
      'Rent, electricity, cleaning, and staff salaries stay fixed even when beds stay empty. Leaving even 3 or 4 seats vacant eats straight into your season profit.',
  },
  {
    icon: IndianRupee,
    title: "Brokers take a month's rent and send poor leads",
    description:
      'Agents ask for a full month of rent as commission and still bring casual enquiries who do not match your hostel rules, budget, or mess setup.',
  },
  {
    icon: BarChart3,
    title: 'No way to measure which marketing works',
    description:
      'With street banners, pamphlets, or WhatsApp forwards, you never know how many students actually viewed your hostel versus how many called you.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: Building2,
    title: 'Check bill & submit application',
    description:
      'Compare our 3 plans, calculate your exact payable bill in the Payment Bill Generator, and submit your hostel details.',
  },
  {
    step: '02',
    icon: MessageCircle,
    title: 'WhatsApp verification & payment',
    description: `Our team contacts you on WhatsApp (${OWNER_OFFER_CONFIG.whatsappDisplay}) to verify KYC/hostel details and confirm your plan payment.`,
  },
  {
    step: '03',
    icon: FileCheck2,
    title: 'Proof upload & Final Approval',
    description:
      'Admin uploads your payment proof inside the Admin Panel, gives Final Approval, and your verified hostel goes live to students.',
  },
];

const INITIAL_FORM = {
  ownerName: '',
  hostelName: '',
  city: '',
  nearestCollege: '',
  totalSeats: '',
  vacantSeats: '',
  phone: '',
  email: '',
  plan: 'Founding Partner',
};

export default function ForOwnersView({
  showToast,
  onSubmitOwnerApplication,
  onOpenOwnerPortal,
  onOpenLegal,
}) {
  const {
    foundingPartnerSpotsRemaining,
    foundingPartnerTotalSpots,
    applicationFormEndpoint,
    whatsappDisplay,
  } = OWNER_OFFER_CONFIG;

  const faqs = getOwnerFaqs(CONTACT_INFO);

  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savedApplication, setSavedApplication] = useState(() =>
    loadStoredState('ownerApplication', null)
  );
  const [showNewForm, setShowNewForm] = useState(() => !loadStoredState('ownerApplication', null));

  const freePlan = OWNER_PLANS.find((p) => p.id === 'Free Listing') || OWNER_PLANS[0];
  const foundingPlan = OWNER_PLANS.find((p) => p.id === 'Founding Partner') || OWNER_PLANS[1];
  const standardPlan = OWNER_PLANS.find((p) => p.id === 'Standard') || OWNER_PLANS[2];

  const selectPlanAndScroll = (planName, targetId = 'owner-apply-form') => {
    setForm((prev) => ({ ...prev, plan: planName }));
    if (targetId === 'owner-apply-form') {
      setShowNewForm(true);
    }
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const totalSeatsNum = Number(form.totalSeats);
    const vacantSeatsNum = Number(form.vacantSeats);
    const cleanPhoneDigits = form.phone.replace(/\D/g, '');

    if (!Number.isFinite(totalSeatsNum) || totalSeatsNum < 1) {
      showToast('Please enter total seats (at least 1).', 'error');
      return;
    }
    if (form.vacantSeats === '' || !Number.isFinite(vacantSeatsNum) || vacantSeatsNum < 0) {
      showToast('Please enter valid vacant seats (0 or more).', 'error');
      return;
    }
    if (vacantSeatsNum > totalSeatsNum) {
      showToast('Vacant seats cannot be more than total seats.', 'error');
      return;
    }
    if (cleanPhoneDigits.length < 10) {
      showToast('Please enter a valid 10-digit phone or WhatsApp number.', 'error');
      return;
    }
    if (!dpdpConsent) {
      showToast('Please accept the privacy consent to submit your application.', 'error');
      return;
    }

    const bill = calculateSubscriptionBill(form.plan);
    const payload = {
      ownerName: form.ownerName.trim(),
      hostelName: form.hostelName.trim(),
      city: form.city.trim(),
      nearestCollege: form.nearestCollege.trim(),
      totalSeats: totalSeatsNum,
      vacantSeats: vacantSeatsNum,
      phone: form.phone.trim(),
      email: form.email.trim(),
      plan: bill.plan.name,
      submittedAt: new Date().toISOString(),
    };

    const endpoint = String(applicationFormEndpoint || '').trim();
    setSubmitting(true);

    try {
      let sentRemotely = false;

      if (endpoint) {
        if (endpoint.includes('docs.google.com/forms')) {
          const bodyData = new FormData();
          Object.entries({
            ...payload,
            totalPayableInr: bill.totalPayableInr,
          }).forEach(([key, val]) => bodyData.append(key, String(val)));
          await fetch(endpoint, { method: 'POST', mode: 'no-cors', body: bodyData });
          sentRemotely = true;
        } else {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ ...payload, totalPayableInr: bill.totalPayableInr }),
          });
          if (!res.ok) {
            throw new Error('Could not send form to the backend endpoint.');
          }
          sentRemotely = true;
        }
      }

      const applicationId = `WMH-APP-${String(Date.now()).slice(-6)}`;
      const structuredMessage = serializeSubscriptionPayload({
        applicationId,
        ...payload,
        amountInr: bill.subtotalInr,
        gstInr: bill.gstInr,
        totalInr: bill.totalPayableInr,
        paymentMode: `WhatsApp Team (${whatsappDisplay})`,
        paymentStatus: 'Pending WhatsApp Contact',
        includes: bill.includes,
      });

      if (onSubmitOwnerApplication) {
        await onSubmitOwnerApplication({
          name: payload.ownerName,
          email: payload.email,
          locationInfo: `${payload.hostelName} — ${payload.city} (Near ${payload.nearestCollege})`,
          message: structuredMessage,
          dpdpConsent: true,
        });
      }

      const storedRecord = {
        applicationId,
        ...payload,
        amountInr: bill.subtotalInr,
        gstInr: bill.gstInr,
        totalInr: bill.totalPayableInr,
        includes: bill.includes,
        status: 'Application Submitted — Waiting for WhatsApp Contact',
        sentRemotely,
      };
      saveStoredState('ownerApplication', storedRecord);
      setSavedApplication(storedRecord);
      setShowNewForm(false);
      setForm(INITIAL_FORM);
      setDpdpConsent(false);
      showToast(
        `Application ${applicationId} submitted! Our team will contact you on WhatsApp (${whatsappDisplay}).`
      );
    } catch (err) {
      showToast(
        err.message ||
          `Could not submit form. Please try again or contact WhatsApp ${whatsappDisplay}.`,
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const savedBill = savedApplication ? calculateSubscriptionBill(savedApplication.plan) : null;

  return (
    <div className="space-y-16 sm:space-y-24 pb-10">
      {/* 1. HERO SECTION */}
      <section
        aria-labelledby="owner-hero-heading"
        className="bg-white-grid border-b border-slate-100 pt-10 pb-14 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>For Hostel &amp; PG Owners • {CONTACT_INFO.domain}</span>
            </div>

            <h1
              id="owner-hero-heading"
              className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]"
            >
              Fill Your Empty Hostel Seats With Direct Student Enquiries,{' '}
              <span className="text-emerald-600">Zero Brokerage.</span>
            </h1>

            <p className="text-slate-600 text-base sm:text-lg max-w-2xl leading-relaxed">
              Show parents and students a Govt ID &amp; PAN verified listing, update vacant beds in
              real time, and get student enquiries straight in your dashboard—without paying brokers
              a month’s rent.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => selectPlanAndScroll('Founding Partner')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-sm sm:text-base shadow-sm transition"
              >
                <span>Become a Founding Partner</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectPlanAndScroll(form.plan, 'owner-bill-generator')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-sm shadow-sm transition"
              >
                <ReceiptText className="w-4 h-4 text-emerald-600" />
                <span>Open Payment Bill Generator</span>
              </button>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-600">
              Pehle {foundingPartnerTotalSpots} owners ke liye sirf ₹999 (Year 1) — apply karne par
              humari team WhatsApp (<strong>{whatsappDisplay}</strong>) par aapse contact karegi.
            </p>
          </div>

          {/* Founding Partner Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-elevated space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Founding Partner Offer</span>
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold tabular-nums">
                  Only {foundingPartnerSpotsRemaining} of {foundingPartnerTotalSpots} spots left
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums">
                    ₹999
                  </span>
                  <span className="text-sm font-semibold text-slate-600">for the first year</span>
                </div>
                <p className="text-xs text-slate-600 font-medium">
                  Regular price: <strong className="text-slate-900">₹5,999/year</strong> (same rate
                  on Year 2 renewal). First {foundingPartnerTotalSpots} owners only.
                </p>
              </div>

              <ul className="space-y-2.5 pt-2 border-t border-slate-100 text-xs sm:text-sm text-slate-700">
                {PAID_PLAN_INCLUSIONS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-semibold leading-relaxed space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>WhatsApp Team Payment &amp; Proof Approval</span>
                </div>
                <div className="text-[11px] font-medium text-emerald-900">
                  Apply karne ke baad humari team {whatsappDisplay} se WhatsApp par contact karegi,
                  payment receive hone par Admin Panel me proof upload karke Final Approval degi.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROBLEM SECTION */}
      <section
        aria-labelledby="owner-problems-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
            The Problem
          </span>
          <h2
            id="owner-problems-heading"
            className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900"
          >
            Why Good Hostels Still Lose Money Every Admission Season
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PROBLEM_POINTS.map((item) => (
            <article
              key={item.title}
              className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft space-y-3"
            >
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-lg text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section
        aria-labelledby="owner-how-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              How It Works
            </span>
            <h2
              id="owner-how-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900"
            >
              Activate Your Subscription in 3 Simple Steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-soft space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-extrabold text-slate-400 tracking-wider tabular-nums">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. PRICING SECTION (3 PLANS) */}
      <section
        id="owner-pricing"
        aria-labelledby="owner-pricing-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 scroll-mt-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Transparent Owner Plans • 0% Commission
            </span>
            <h2
              id="owner-pricing-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900"
            >
              Simple Annual Pricing Without Renewal Surprises
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Founding Partners lock ₹999 for the first year and renew at our standard ₹5,999/year
              rate afterwards.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-extrabold self-start md:self-auto tabular-nums">
            <span>
              Only {foundingPartnerSpotsRemaining} of {foundingPartnerTotalSpots} spots left
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Free Listing */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-soft flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  {freePlan.name}
                </h3>
                <p className="text-xs text-slate-500 mt-1">{freePlan.subtitle}</p>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                  ₹{freePlan.priceInr.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {freePlan.periodLabel}
                </span>
              </div>

              <ul className="space-y-3 pt-4 border-t border-slate-100 text-sm">
                {freePlan.includes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-slate-700">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
                {freePlan.excludes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-slate-500">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => selectPlanAndScroll(freePlan.id)}
                className="w-full py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm transition"
              >
                Choose {freePlan.name}
              </button>
              <button
                type="button"
                onClick={() => selectPlanAndScroll(freePlan.id, 'owner-bill-generator')}
                className="w-full py-2 text-xs font-bold text-emerald-700 hover:underline"
              >
                View ₹0 Bill Breakdown ↓
              </button>
            </div>
          </div>

          {/* Card 2: Founding Partner (Highlighted) */}
          <div className="order-first lg:order-none bg-white border-2 border-emerald-600 rounded-3xl p-6 sm:p-7 shadow-elevated flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold">
                  {foundingPlan.badge}
                </span>
              </div>

              <div className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold tabular-nums">
                Only {foundingPartnerSpotsRemaining} of {foundingPartnerTotalSpots} spots left
              </div>

              <div>
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  {foundingPlan.name}
                </h3>
                <p className="text-xs text-slate-600 mt-1">{foundingPlan.subtitle}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-4xl font-extrabold text-slate-900 tabular-nums">
                    ₹{foundingPlan.priceInr.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm font-semibold text-slate-600">
                    {foundingPlan.periodLabel}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  <strong>Standard price: ₹{standardPlan.priceInr.toLocaleString('en-IN')}/year.</strong>{' '}
                  Founding Partners renew at the regular ₹{standardPlan.priceInr.toLocaleString('en-IN')}/year
                  price after the first year.
                </div>
              </div>

              <ul className="space-y-2.5 pt-2 border-t border-slate-100 text-sm text-slate-700">
                {foundingPlan.includes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => selectPlanAndScroll(foundingPlan.id)}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <span>Become a Founding Partner</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectPlanAndScroll(foundingPlan.id, 'owner-bill-generator')}
                className="w-full py-1.5 text-xs font-bold text-emerald-700 hover:underline"
              >
                Generate ₹{foundingPlan.priceInr.toLocaleString('en-IN')} Bill ↓
              </button>
              <p className="text-[11px] text-center text-slate-500">
                Apply karein — humari team WhatsApp ({whatsappDisplay}) par contact karke payment
                complete karwayegi
              </p>
            </div>
          </div>

          {/* Card 3: Standard */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-soft flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  {standardPlan.name}
                </h3>
                <p className="text-xs text-slate-500 mt-1">{standardPlan.subtitle}</p>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                  ₹{standardPlan.priceInr.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {standardPlan.periodLabel}
                </span>
              </div>

              <ul className="space-y-2.5 pt-4 border-t border-slate-100 text-sm text-slate-700">
                {standardPlan.includes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong>First {foundingPartnerTotalSpots} spots open:</strong> Founding Partners
                  pay ₹{foundingPlan.priceInr.toLocaleString('en-IN')} for Year 1 before Standard
                  pricing applies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectPlanAndScroll(standardPlan.id)}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-sm transition"
              >
                Choose {standardPlan.name} Plan
              </button>
              <button
                type="button"
                onClick={() => selectPlanAndScroll(standardPlan.id, 'owner-bill-generator')}
                className="w-full py-1.5 text-xs font-bold text-emerald-700 hover:underline"
              >
                Generate ₹{standardPlan.priceInr.toLocaleString('en-IN')} Bill ↓
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PAYMENT BILL GENERATOR SECTION */}
      <section
        id="owner-bill-generator"
        aria-labelledby="owner-bill-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20"
      >
        <PaymentBillGenerator
          selectedPlan={form.plan}
          onSelectPlan={(planId) => setForm((prev) => ({ ...prev, plan: planId }))}
          prefillDetails={form}
          onApplyWithPlan={(planId, details) => {
            setForm((prev) => ({
              ...prev,
              plan: planId,
              ownerName: details.ownerName || prev.ownerName,
              hostelName: details.hostelName || prev.hostelName,
              city: details.city || prev.city,
              nearestCollege: details.nearestCollege || prev.nearestCollege,
              totalSeats: details.totalSeats || prev.totalSeats,
              phone: details.phone || prev.phone,
            }));
            selectPlanAndScroll(planId);
          }}
          showToast={showToast}
        />
      </section>

      {/* 6. FAQ + 7. APPLICATION FORM */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* FAQ Column */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Owner Questions Answered
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-soft"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-bold text-sm text-slate-900 hover:text-emerald-700 transition"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-3 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Application Form Column */}
        <div
          id="owner-apply-form"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-elevated space-y-6 scroll-mt-20"
        >
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Apply Now • WhatsApp Team Verification ({whatsappDisplay})
            </span>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Apply for Subscription or Free Listing
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Submit your hostel details below. Humari team WhatsApp (
              <strong>{whatsappDisplay}</strong>) par aapse contact karke payment verify karegi, aur
              Admin Panel me payment proof upload hone ke baad Final Approval milega.
            </p>
          </div>

          {savedApplication && showNewForm && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-700">
                Latest Application: <strong>{savedApplication.applicationId}</strong> (
                <span className="text-emerald-700 font-bold">{savedApplication.status}</span>)
              </span>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="font-bold text-emerald-700 hover:underline"
              >
                View Application Status →
              </button>
            </div>
          )}

          {savedApplication && !showNewForm ? (
            <div className="p-6 sm:p-7 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                        {savedApplication.applicationId}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                        {savedApplication.status}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-slate-900">
                      Application Status — {savedApplication.hostelName}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      Owner: <strong>{savedApplication.ownerName}</strong> • {savedApplication.city}{' '}
                      (Near {savedApplication.nearestCollege}) •{' '}
                      <strong>
                        {savedApplication.vacantSeats}/{savedApplication.totalSeats}
                      </strong>{' '}
                      vacant seats • Plan: <strong>{savedApplication.plan}</strong>.
                    </p>
                  </div>
                </div>
              </div>

              {savedBill && (
                <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="font-bold text-slate-900">
                      Payable Bill Summary ({savedBill.plan.name})
                    </span>
                    <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                      Total Bill: ₹{savedBill.totalPayableInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    <strong>Includes:</strong> {savedBill.includes.join(' • ')}
                  </div>
                </div>
              )}

              <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3 text-xs text-slate-700">
                <div className="font-bold text-slate-900">Subscription &amp; Approval Tracker:</div>
                <ol className="space-y-2">
                  <li className="flex items-start gap-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] shrink-0 mt-0.5">
                      DONE
                    </span>
                    <span>
                      <strong>1. Application Submitted:</strong> Details &amp;{' '}
                      <strong>{savedApplication.plan}</strong> subscription query recorded for Admin
                      Panel review.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] shrink-0 mt-0.5">
                      NEXT
                    </span>
                    <span>
                      <strong>2. WhatsApp Team Contact ({whatsappDisplay}):</strong> Humari team
                      WhatsApp par aapse details &amp; payment confirm karegi (aap niche diye button
                      se turant WhatsApp message bhi bhej sakte hain).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] shrink-0 mt-0.5">
                      PENDING
                    </span>
                    <span>
                      <strong>3. Payment Proof Upload &amp; Final Approval:</strong> Payment accept
                      hone ke baad Admin aapka payment proof upload karke Final Approval dega.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] shrink-0 mt-0.5">
                      PENDING
                    </span>
                    <span>
                      <strong>4. Live Verified Listing:</strong> Hostel students ko verified status
                      (aur paid plans me Priority Placement) ke sath dikhega.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={buildTeamWhatsAppUrl({
                    applicationId: savedApplication.applicationId,
                    ownerName: savedApplication.ownerName,
                    hostelName: savedApplication.hostelName,
                    city: savedApplication.city,
                    phone: savedApplication.phone,
                    planName: savedApplication.plan,
                    totalPayableInr: savedBill?.totalPayableInr || 0,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Confirm on WhatsApp ({whatsappDisplay})</span>
                </a>
                {onOpenOwnerPortal && (
                  <button
                    type="button"
                    onClick={onOpenOwnerPortal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold transition shadow-sm"
                  >
                    <span>Open Owner Portal (KYC &amp; Setup)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition"
                >
                  Submit Another Hostel
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="owner-name" className="block text-xs font-semibold text-slate-700">
                    Owner Name *
                  </label>
                  <input
                    id="owner-name"
                    required
                    type="text"
                    value={form.ownerName}
                    onChange={(e) => setForm((prev) => ({ ...prev, ownerName: e.target.value }))}
                    placeholder="e.g. Rajesh Kumar"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-hostel-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Hostel / PG Name *
                  </label>
                  <input
                    id="owner-hostel-name"
                    required
                    type="text"
                    value={form.hostelName}
                    onChange={(e) => setForm((prev) => ({ ...prev, hostelName: e.target.value }))}
                    placeholder="e.g. Vidya Residency Boys Hostel"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="owner-city" className="block text-xs font-semibold text-slate-700">
                    City *
                  </label>
                  <input
                    id="owner-city"
                    required
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="e.g. Kota, Pune, Greater Noida"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-college"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nearest College / Coaching *
                  </label>
                  <input
                    id="owner-college"
                    required
                    type="text"
                    value={form.nearestCollege}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, nearestCollege: e.target.value }))
                    }
                    placeholder="e.g. Allen, DU North Campus, MIT-WPU"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-total-seats"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Number of Seats (Total) *
                  </label>
                  <input
                    id="owner-total-seats"
                    required
                    type="text"
                    inputMode="numeric"
                    value={form.totalSeats}
                    onFocus={(e) => {
                      if (String(e.target.value) === '0') e.target.select();
                    }}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        totalSeats: sanitizeNumericInput(e.target.value),
                      }))
                    }
                    placeholder="e.g. 50"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-vacant-seats"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Number of Vacant Seats *
                  </label>
                  <input
                    id="owner-vacant-seats"
                    required
                    type="text"
                    inputMode="numeric"
                    value={form.vacantSeats}
                    onFocus={(e) => {
                      if (String(e.target.value) === '0') e.target.select();
                    }}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        vacantSeats: sanitizeNumericInput(e.target.value),
                      }))
                    }
                    placeholder="e.g. 12"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-phone"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Phone / WhatsApp *
                  </label>
                  <input
                    id="owner-phone"
                    required
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="e.g. +91 98XXXXXXXX"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email Address *
                  </label>
                  <input
                    id="owner-email"
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="owner@example.com"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <fieldset className="space-y-2 pt-1">
                <legend className="text-xs font-semibold text-slate-700">
                  Plan Interested In *
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {OWNER_PLANS.map((option) => {
                    const selected = form.plan === option.id;
                    return (
                      <label
                        key={option.id}
                        className={`cursor-pointer rounded-2xl p-3.5 border transition flex items-start gap-2.5 ${
                          selected
                            ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                            : 'bg-slate-50 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="owner-plan"
                          value={option.id}
                          checked={selected}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, plan: e.target.value }))
                          }
                          className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-slate-900">
                            {option.name} ({option.priceLabel})
                          </div>
                          <div className="text-[11px] text-slate-600 leading-snug">
                            {option.subtitle}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  required
                  checked={dpdpConsent}
                  onChange={(e) => setDpdpConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  I consent to WheresMyHostel contacting me on phone/WhatsApp/email regarding this
                  hostel listing application (
                  {onOpenLegal ? (
                    <button
                      type="button"
                      onClick={onOpenLegal}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      DPDP Privacy Notice
                    </button>
                  ) : (
                    'DPDP Act 2023'
                  )}
                  ).
                </span>
              </label>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-2"
                >
                  <span>{submitting ? 'Submitting Application...' : 'Submit Application'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-xs text-center text-slate-500">
                  Abhi koi automatic payment nahi kat-egi — submit karte hi humari team{' '}
                  <strong>WhatsApp ({whatsappDisplay})</strong> par aapse contact karegi aur
                  Admin Panel me payment proof upload karke Final Approval degi.
                </p>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={CONTACT_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-700"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{CONTACT_INFO.phoneDisplay}</span>
              </a>
              <a
                href={`mailto:${CONTACT_INFO.email}`}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-700"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span>{CONTACT_INFO.email}</span>
              </a>
            </div>

            {onOpenOwnerPortal && (
              <button
                type="button"
                onClick={onOpenOwnerPortal}
                className="font-bold text-emerald-700 hover:underline text-left sm:text-right"
              >
                Already verified? Open Owner Portal →
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
