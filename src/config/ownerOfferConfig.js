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
  freeListingOwnerCommissionInr: 1000,
  studentFeeInr: 0,
  gstPercent: 0,
  gstNote: 'GST (0% — Currently Not Charged)',
};

export const PAID_PLAN_INCLUSIONS = [
  '0% per-student brokerage & commission (pure subscription plan)',
  'Verified badge (Govt ID + PAN verified)',
  'Live vacancy listing the owner can update themselves',
  'Team-assisted lead log: profile views & student seat requests via WheresMyHostel',
  'Priority placement + analytics (views vs enquiries)',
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
    portalLabel: 'Free Listing (₹1,000/student by Owner)',
    priceInr: 0,
    regularAnchorInr: 0,
    perStudentCommissionInr: OWNER_OFFER_CONFIG.freeListingOwnerCommissionInr,
    priceLabel: '₹0 Upfront',
    periodLabel: '₹1,000 / student on admission',
    subtitle: '₹0 upfront listing fee — Owner pays ₹1,000 brokerage per confirmed student admission (₹0 for students).',
    renewalNote: '₹0 annual charge • Owner pays ₹1,000/admitted student • Students pay ₹0',
    isPaid: false,
    highlighted: false,
    includes: [
      'Basic hostel listing in student search',
      '₹0 upfront subscription fee (students also pay ₹0)',
      'Live vacant seat updates via Owner Portal',
      'Owner pays ₹1,000 brokerage per confirmed student admission',
    ],
    excludes: [
      '₹1,000 per-student owner brokerage applies on admissions',
      'No lead dashboard or analytics (views vs enquiries)',
      'No priority placement in search results',
    ],
  },
  {
    id: 'Partner PGs / Hostels',
    portalId: 'Partner PGs / Hostels (Paid)',
    name: 'Partner PGs / Hostels',
    portalLabel: 'Paid Plan — Partner PGs / Hostels (0% Commission)',
    badge: `Partner PGs / Hostels Offer, first ${OWNER_OFFER_CONFIG.partnerTotalSpots} listings only`,
    priceInr: OWNER_OFFER_CONFIG.partnerAmountInr,
    regularAnchorInr: OWNER_OFFER_CONFIG.standardAmountInr,
    perStudentCommissionInr: 0,
    priceLabel: `₹${OWNER_OFFER_CONFIG.partnerAmountInr.toLocaleString('en-IN')} / Year 1`,
    periodLabel: 'for the first year (0% brokerage)',
    subtitle: 'Pure annual subscription — 0% brokerage & 0% commission per student admission.',
    renewalNote: `Standard price: ₹${OWNER_OFFER_CONFIG.standardAmountInr.toLocaleString('en-IN')}/year on Year 2+ renewal • Zero per-student brokerage/commission • Students pay ₹0`,
    isPaid: true,
    highlighted: true,
    includes: [...PAID_PLAN_INCLUSIONS],
    excludes: [],
  },
  {
    id: 'Standard',
    portalId: 'Standard (Paid)',
    name: 'Standard',
    portalLabel: 'Paid Plan — Standard Annual (0% Commission)',
    priceInr: OWNER_OFFER_CONFIG.standardAmountInr,
    regularAnchorInr: OWNER_OFFER_CONFIG.standardAmountInr,
    perStudentCommissionInr: 0,
    priceLabel: `₹${OWNER_OFFER_CONFIG.standardAmountInr.toLocaleString('en-IN')} / Year`,
    periodLabel: 'per year (0% brokerage)',
    subtitle: 'Pure annual subscription — zero brokerage & zero per-student commission.',
    renewalNote: 'Manual annual renewal • Zero auto-debit • Zero per-student brokerage/commission • Students pay ₹0',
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
  title: 'For Hostel Owners — Subscription Plans (0% Commission) & Free Listing | WheresMyHostel.com',
  description:
    'Students always pay ₹0. Choose subscription-only plans — Partner PGs / Hostels (₹999 Year 1) or Standard (₹5,999/yr) with 0% commission — or Free Listing (₹0 upfront, ₹1,000 paid by owner per confirmed student admission).',
  ogTitle: 'For Hostel & PG Owners — 0% Commission Subscription & Free Listing | WheresMyHostel.com',
  ogDescription:
    'Govt ID & PAN verified hostel listings. Students never pay any fee; owners choose 0% commission annual subscriptions or ₹1,000/admission Free Listing.',
  ogUrl: 'https://wheresmyhostel.com/for-owners',
};

export function getOwnerFaqs(contactInfo) {
  const whatsappDisplay = contactInfo?.phoneDisplay || OWNER_OFFER_CONFIG.whatsappDisplay;
  return [
    {
      q: 'I already get students through other ways',
      a: 'Most hostel owners use word of mouth or local contacts during peak weeks—and still end up with empty beds later. WheresMyHostel runs alongside what you already do: paid subscription plans carry 0% per-student brokerage, while students always pay ₹0.',
    },
    {
      q: 'What are the steps for listing & plan activation',
      a: `Activation follows 5 clear steps: (1) Details Fill, (2) Document Verification (Residence Certificate + Gov ID PDF), (3) Document Review, (4) Payment via our official WhatsApp desk (${whatsappDisplay}) for paid plans, and (5) Payment Verification & Authorisation.`,
    },
    {
      q: 'How does brokerage work on Free Listing vs Paid Subscriptions',
      a: `WheresMyHostel NEVER charges a single rupee to students (₹0 student fee always). On the ₹0 Free Listing plan, the hostel owner pays ₹${OWNER_OFFER_CONFIG.freeListingOwnerCommissionInr.toLocaleString('en-IN')} brokerage to WheresMyHostel per confirmed student admission. Partner PGs / Hostels (₹999/yr) and Standard (₹5,999/yr) are pure subscription plans with 0% brokerage and 0% per-student commission. Our team (${whatsappDisplay}) coordinates all student visits directly.`,
    },
    {
      q: 'What happens after the first year',
      a: 'There are no surprise charges or auto-debits. Partner PGs / Hostels pay ₹999 for the first year. From Year 2 onward, renewal is at our regular Standard plan rate of ₹5,999 per year—and only if you choose to continue.',
    },
    {
      q: 'How do I get my official plan bill & payment confirmation',
      a: `Once you submit your application, our Admin team verifies your hostel details and KYC documents, generates your itemized payment bill from the Admin Portal, and shares it directly on WhatsApp (${whatsappDisplay}) prior to payment verification & authorisation.`,
    },
  ];
}
