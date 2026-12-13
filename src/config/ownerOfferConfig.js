/**
 * ============================================================================
 * WheresMyHostel.com — Owner Pricing, Bill Config & WhatsApp Application Setup
 * ============================================================================
 * Update the values inside OWNER_OFFER_CONFIG below whenever needed:
 *
 * 1. foundingPartnerSpotsRemaining:
 *    Starts at 50. Reduce this number only when a Founding Partner owner
 *    completes payment verification & final approval (e.g. 50 -> 49 -> 48).
 *
 * 2. whatsappNumber / whatsappDisplay:
 *    Official team WhatsApp number where owners are contacted after submitting
 *    their subscription application (+91 6291798411).
 *
 * 3. gstPercent:
 *    Currently 0 (GST not charged). Update if/when GST billing applies.
 *
 * 4. applicationFormEndpoint:
 *    Optional Formspree / Google Form URL for backup email alerts in addition
 *    to Cloudflare Admin Panel > Subscription Queries.
 * ============================================================================
 */
export const OWNER_OFFER_CONFIG = {
  foundingPartnerSpotsRemaining: 50,
  foundingPartnerTotalSpots: 50,
  applicationFormEndpoint: '',
  paymentMode: 'whatsapp',
  whatsappNumber: '916291798411',
  whatsappDisplay: '+91 6291798411',
  foundingPartnerAmountInr: 999,
  standardAmountInr: 5999,
  freeAmountInr: 0,
  gstPercent: 0,
  gstNote: 'GST (0% — Currently Not Charged)',
};

export const PAID_PLAN_INCLUSIONS = [
  'Verified badge (Govt ID + PAN verified)',
  'Live vacancy listing the owner can update themselves',
  'Lead dashboard: profile views, student enquiries, student contact details',
  'Analytics: views vs enquiries',
  'Priority placement in search results',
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
    renewalNote: 'Zero annual charge • Upgrade anytime via WhatsApp',
    isPaid: false,
    highlighted: false,
    includes: [
      'Basic hostel listing in student search',
      'Zero cost & zero brokerage',
      'Live vacant seat updates via Owner Portal',
    ],
    excludes: [
      'No lead dashboard (no enquiry & contact log)',
      'No analytics (views vs enquiries)',
      'No priority placement in search results',
    ],
  },
  {
    id: 'Founding Partner',
    portalId: 'Founding Partner (Paid)',
    name: 'Founding Partner',
    portalLabel: 'Paid Plan — Founding Partner Offer',
    badge: `Founding Partner Offer, first ${OWNER_OFFER_CONFIG.foundingPartnerTotalSpots} owners only`,
    priceInr: OWNER_OFFER_CONFIG.foundingPartnerAmountInr,
    regularAnchorInr: OWNER_OFFER_CONFIG.standardAmountInr,
    priceLabel: `₹${OWNER_OFFER_CONFIG.foundingPartnerAmountInr.toLocaleString('en-IN')} / Year 1`,
    periodLabel: 'for the first year',
    subtitle: 'Includes everything in Standard plus Year-1 Founding rate.',
    renewalNote: `Standard price: ₹${OWNER_OFFER_CONFIG.standardAmountInr.toLocaleString('en-IN')}/year on Year 2+ renewal • First ${OWNER_OFFER_CONFIG.foundingPartnerTotalSpots} owners only`,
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
    subtitle: 'Regular annual plan — also the Year 2+ renewal rate for Founding Partners.',
    renewalNote: 'Manual annual renewal • Zero auto-debit, zero per-student brokerage',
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
    ? [...plan.includes, 'WhatsApp team payment verification & Admin approval']
    : [...plan.includes, ...plan.excludes],
}));

export const OWNER_PAGE_SEO = {
  title: 'For Hostel Owners — Zero Brokerage & Founding Partner Offer | WheresMyHostel.com',
  description:
    'Fill empty student hostel and PG seats directly with zero brokerage. Compare Free, Founding Partner (₹999 Year 1), and Standard (₹5,999/yr) plans, generate an itemized payment bill, and activate quickly via WhatsApp team verification.',
  ogTitle: 'For Hostel & PG Owners — Zero-Brokerage Student Enquiries | WheresMyHostel.com',
  ogDescription:
    'Get a Govt ID & PAN verified hostel listing, live vacancy control, views vs enquiries analytics, priority placement, and transparent annual billing.',
  ogUrl: 'https://wheresmyhostel.com/#/for-owners',
};

export function getOwnerFaqs(contactInfo) {
  const whatsappDisplay = contactInfo?.phoneDisplay || OWNER_OFFER_CONFIG.whatsappDisplay;
  return [
    {
      q: 'I already get students through other ways',
      a: 'Most hostel owners use word of mouth, banners, or local contacts during peak weeks—and still end up with empty beds when students join late or drop out. WheresMyHostel runs alongside what you already do with zero commission per student, lets you show live vacant seats, and tracks exact profile views vs enquiries.',
    },
    {
      q: 'How do payment and plan activation work',
      a: `Nothing is charged automatically on this website. First check your exact total and included features in the Payment Bill Generator, then submit your application. Our team contacts you on WhatsApp (${whatsappDisplay}) to confirm your hostel details and share payment steps. Once paid, our Admin uploads your payment proof in the Admin Panel and issues Final Approval.`,
    },
    {
      q: 'What counts as a lead',
      a: 'A "lead" means a real student enquiry submitted through WheresMyHostel whose student contact details reach you. Simply having someone view your hostel profile page does not count as a lead.',
    },
    {
      q: 'What happens after the first year',
      a: 'There are no surprise charges or auto-debits. Founding Partners pay ₹999 for the first year. From Year 2 onward, renewal is at our regular Standard plan rate of ₹5,999 per year—and only if you choose to continue. If you prefer not to renew the paid plan, your hostel stays on the Free basic listing.',
    },
    {
      q: 'What is included in the Payment Bill Generator',
      a: 'Before you apply or pay anything, the Payment Bill Generator shows your selected plan rate, Founding Partner Year-1 discount (if applicable), GST (currently ₹0), total payable bill, renewal terms, and the full list of features included in your plan.',
    },
  ];
}
