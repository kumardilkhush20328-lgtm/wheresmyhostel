/**
 * ============================================================================
 * WheresMyHostel.com — Owner Pricing, Bill Config & Onboarding Terms Config
 * ============================================================================
 * Update OWNER_OFFER_CONFIG values below whenever needed:
 *
 * 1. partnerSpotsRemaining:
 *    Starts at 50. Reduce only when a Partner PGs / Hostels listing completes
 *    payment verification and authorisation (e.g. 50 -> 49 -> 48).
 *
 * 2. whatsappNumber / whatsappDisplay:
 *    Official WhatsApp payment desk (+91 6291798411).
 *
 * 3. gstPercent:
 *    Currently 0 (GST not charged). Update if/when GST billing applies.
 * ============================================================================
 */
export const OWNER_OFFER_CONFIG = {
  partnerSpotsRemaining: 50,
  partnerTotalSpots: 50,
  applicationFormEndpoint: '',
  paymentMode: 'whatsapp',
  whatsappNumber: '916291798411',
  whatsappDisplay: '+91 6291798411',
  partnerAmountInr: 999,
  standardAmountInr: 5999,
  freeAmountInr: 0,
  studentAdmissionFeeInr: 1000,
  gstPercent: 0,
  gstNote: 'GST (0% — Currently Not Charged)',
};

export const PAID_PLAN_INCLUSIONS = [
  'Verified badge (Govt ID + PAN verified)',
  'Live vacancy listing the owner can update themselves',
  'Team-assisted lead log: profile views & student seat requests routed by WheresMyHostel',
  'Analytics: views vs enquiries',
  'Priority placement in search results',
];

export const OWNER_ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Details Fill',
    description: 'Submit hostel profile, seat count, rent/mess details, and plan selection.',
  },
  {
    step: '02',
    title: 'Document Verification',
    description: 'Upload Residence Certificate (Photo + PDF) and 1 Government ID PDF.',
  },
  {
    step: '03',
    title: 'Document Review',
    description: 'Submitted property details and KYC documents undergo compliance review.',
  },
  {
    step: '04',
    title: 'Payment',
    description: 'Complete annual subscription payment for paid plans (₹0 for Free Listing).',
  },
  {
    step: '05',
    title: 'Payment Verification & Authorisation',
    description: 'Payment proof is verified and your hostel listing is authorised live.',
  },
];

export const OWNER_PLANS = [
  {
    id: 'Free Listing',
    portalId: 'Free Listing',
    name: 'Free Listing',
    portalLabel: 'Free Listing',
    priceInr: 0,
    regularAnchorInr: 0,
    priceLabel: '₹0',
    periodLabel: 'Zero cost',
    subtitle: 'Basic hostel presence at zero cost.',
    renewalNote: 'Zero annual charge • Upgrade anytime',
    isPaid: false,
    highlighted: false,
    includes: [
      'Basic hostel listing in student search',
      'Zero annual listing fee (₹0)',
      'Live vacant seat updates via Owner Portal',
      'Team-assisted student admissions (₹1,000 paid by student on admission)',
    ],
    excludes: [
      'No lead dashboard (no enquiry analytics log)',
      'No analytics (views vs enquiries)',
      'No priority placement in search results',
    ],
  },
  {
    id: 'Partner PGs / Hostels',
    portalId: 'Partner PGs / Hostels (Paid)',
    name: 'Partner PGs / Hostels',
    portalLabel: 'Paid Plan — Partner PGs / Hostels',
    badge: `Partner PGs / Hostels Offer, first ${OWNER_OFFER_CONFIG.partnerTotalSpots} listings only`,
    priceInr: OWNER_OFFER_CONFIG.partnerAmountInr,
    regularAnchorInr: OWNER_OFFER_CONFIG.standardAmountInr,
    priceLabel: `₹${OWNER_OFFER_CONFIG.partnerAmountInr.toLocaleString('en-IN')} / Year 1`,
    periodLabel: 'for the first year',
    subtitle: 'Includes everything in Standard at our Year-1 Partner PG / Hostel rate.',
    renewalNote: `Standard price: ₹${OWNER_OFFER_CONFIG.standardAmountInr.toLocaleString('en-IN')}/year on Year 2+ renewal • First ${OWNER_OFFER_CONFIG.partnerTotalSpots} listings only • ₹1,000/student paid by student on admission`,
    isPaid: true,
    highlighted: true,
    includes: [...PAID_PLAN_INCLUSIONS],
    excludes: [],
  },
  {
    id: 'Standard',
    portalId: 'Standard (Paid)',
    name: 'Standard',
    portalLabel: 'Paid Plan — Standard Annual',
    priceInr: OWNER_OFFER_CONFIG.standardAmountInr,
    regularAnchorInr: OWNER_OFFER_CONFIG.standardAmountInr,
    priceLabel: `₹${OWNER_OFFER_CONFIG.standardAmountInr.toLocaleString('en-IN')} / Year`,
    periodLabel: 'per year',
    subtitle: 'Regular annual plan — also the Year 2+ renewal rate for Partner PGs / Hostels.',
    renewalNote: 'Manual annual renewal • Zero auto-debit • ₹1,000/student paid by student on confirmed admission',
    isPaid: true,
    highlighted: false,
    includes: [...PAID_PLAN_INCLUSIONS],
    excludes: [],
  },
];

export const OWNER_PORTAL_PLANS = OWNER_PLANS.map((plan) => ({
  id: plan.portalId,
  baseId: plan.id,
  label: plan.portalLabel,
  priceInr: plan.priceInr,
  priceLabel: plan.priceLabel,
  subtitle: plan.subtitle,
  renewalNote: plan.isPaid ? plan.renewalNote : '',
  highlights: plan.isPaid
    ? [...plan.includes, 'WhatsApp payment verification & authorisation']
    : [...plan.includes, ...plan.excludes],
}));

export const OWNER_PAGE_SEO = {
  title: 'For Hostel Owners — Partner PGs / Hostels & Team-Assisted Admissions | WheresMyHostel.com',
  description:
    'Fill empty student hostel and PG seats with team-assisted admissions. Compare Free, Partner PGs / Hostels (₹999 Year 1), and Standard (₹5,999/yr) plans; ₹1,000 student admission assistance per confirmed seat.',
  ogTitle: 'For Hostel & PG Owners — Team-Assisted Student Admissions | WheresMyHostel.com',
  ogDescription:
    'Govt ID & PAN verified hostel listings, live vacancy control, views vs enquiries analytics, priority placement, and team-coordinated admissions.',
  ogUrl: 'https://wheresmyhostel.com/#/for-owners',
};

export function getOwnerFaqs(contactInfo) {
  const whatsappDisplay = contactInfo?.phoneDisplay || OWNER_OFFER_CONFIG.whatsappDisplay;
  return [
    {
      q: 'I already get students through other ways',
      a: 'Most hostel owners use word of mouth or local contacts during peak weeks—and still end up with empty beds later. WheresMyHostel runs alongside what you already do, pre-screens students through our team, lets you show live vacant seats, and tracks exact profile views vs enquiries.',
    },
    {
      q: 'What are the steps for listing & plan activation',
      a: `Activation follows 5 clear steps: (1) Details Fill, (2) Document Verification (Residence Certificate + Gov ID PDF), (3) Document Review, (4) Payment via our official WhatsApp desk (${whatsappDisplay}) for paid plans, and (5) Payment Verification & Authorisation.`,
    },
    {
      q: 'How do student enquiries & ₹1,000 per-student admission assistance work',
      a: `Students cannot view direct owner phone numbers. They send their name and hostel choice to WheresMyHostel (${whatsappDisplay}), our team verifies and assists them through visits, and students pay ₹${OWNER_OFFER_CONFIG.studentAdmissionFeeInr.toLocaleString('en-IN')} admission assistance fee per confirmed seat.`,
    },
    {
      q: 'What happens after the first year',
      a: 'There are no surprise charges or auto-debits. Partner PGs / Hostels pay ₹999 for the first year. From Year 2 onward, renewal is at our regular Standard plan rate of ₹5,999 per year—and only if you choose to continue.',
    },
    {
      q: 'What is included in the Payment Bill Generator',
      a: 'Before paying anything, the Payment Bill Generator shows your selected plan rate, Partner PGs / Hostels Year-1 savings (if applicable), GST (currently ₹0), total payable bill, renewal terms, and the complete list of included features.',
    },
  ];
}
