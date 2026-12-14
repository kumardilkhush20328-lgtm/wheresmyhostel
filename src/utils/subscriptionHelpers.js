import { OWNER_OFFER_CONFIG, OWNER_PLANS } from '../config/ownerOfferConfig';

const STRUCTURED_PREFIX = '__WMH_SUB__';

export const SUBSCRIPTION_STATUSES = [
  'Owner Application',
  'WhatsApp Contacted',
  'Payment Proof Uploaded',
  'Final Approved',
  'Rejected',
];

/**
 * Resolve any plan identifier ('Partner PGs / Hostels', 'Standard', 'Free Listing', or legacy labels)
 * to a canonical entry from OWNER_PLANS.
 */
export function resolveOwnerPlan(planInput) {
  const raw = String(planInput || '').toLowerCase();
  if (
    raw.includes('partner') ||
    raw.includes('pioneer') ||
    raw.includes('campus') ||
    raw.includes('founding') ||
    raw.includes('999')
  ) {
    return OWNER_PLANS.find((p) => p.id === 'Partner PGs / Hostels') || OWNER_PLANS[1];
  }
  if (raw.includes('standard') || raw.includes('5999') || raw.includes('5,999')) {
    return OWNER_PLANS.find((p) => p.id === 'Standard') || OWNER_PLANS[2];
  }
  if (raw.includes('paid')) {
    return OWNER_PLANS.find((p) => p.id === 'Partner PGs / Hostels') || OWNER_PLANS[1];
  }
  return OWNER_PLANS.find((p) => p.id === 'Free Listing') || OWNER_PLANS[0];
}

/**
 * Compute itemized bill totals and included benefits for a selected plan.
 */
export function calculateSubscriptionBill(planInput) {
  const plan = resolveOwnerPlan(planInput);
  const gstPercent = Number(OWNER_OFFER_CONFIG.gstPercent) || 0;
  const subtotalInr = Number(plan.priceInr) || 0;
  const standardAnchorInr = Number(plan.regularAnchorInr) || subtotalInr;
  const partnerSavingsInr =
    plan.id === 'Partner PGs / Hostels' && standardAnchorInr > subtotalInr
      ? standardAnchorInr - subtotalInr
      : 0;
  const gstInr = Math.round((subtotalInr * gstPercent) / 100);
  const totalPayableInr = subtotalInr + gstInr;
  const perStudentCommissionInr = Number(plan.perStudentCommissionInr) || 0;

  return {
    plan,
    planId: plan.id,
    portalPlanId: plan.portalId,
    standardAnchorInr,
    partnerSavingsInr,
    subtotalInr,
    gstPercent,
    gstInr,
    totalPayableInr,
    perStudentCommissionInr,
    includes: plan.includes || [],
    excludes: plan.excludes || [],
    renewalNote: plan.renewalNote || '',
  };
}

/**
 * Build a pre-filled WhatsApp chat link to WheresMyHostel team.
 */
export function buildTeamWhatsAppUrl({
  applicationId = '',
  ownerName = '',
  hostelName = '',
  city = '',
  phone = '',
  planName = 'Partner PGs / Hostels',
  totalPayableInr = 0,
}) {
  const waNum = OWNER_OFFER_CONFIG.whatsappNumber || '916291798411';
  const lines = [
    'Hello WheresMyHostel Team,',
    applicationId
      ? `My hostel application reference is ${applicationId}.`
      : 'I want to complete payment & authorisation for my hostel plan on WheresMyHostel.com.',
    ownerName ? `Owner: ${ownerName}` : '',
    hostelName ? `Hostel/PG: ${hostelName}` : '',
    city ? `City: ${city}` : '',
    phone ? `Phone/WhatsApp: ${phone}` : '',
    `Selected Plan: ${planName}`,
    `Total Payable Bill: ₹${Number(totalPayableInr || 0).toLocaleString('en-IN')}`,
    'Kindly proceed with payment & authorisation.',
  ].filter(Boolean);

  return `https://wa.me/${waNum}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Build a direct WhatsApp link from Admin console to an applicant's phone number.
 */
export function buildApplicantWhatsAppUrl({
  applicantPhone = '',
  ownerName = '',
  hostelName = '',
  applicationId = '',
  planName = '',
  totalPayableInr = 0,
}) {
  const digits = String(applicantPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const targetDigits = digits.length === 10 ? `91${digits}` : digits;
  const text = [
    `Hello ${ownerName || 'Hostel Owner'},`,
    `This is WheresMyHostel.com regarding your ${planName || 'hostel'} application${applicationId ? ` (${applicationId})` : ''}${hostelName ? ` for ${hostelName}` : ''}.`,
    totalPayableInr > 0
      ? `Your itemized plan bill is ₹${Number(totalPayableInr).toLocaleString('en-IN')}. Please confirm your details to proceed with payment verification & authorisation.`
      : 'Please confirm your hostel details to proceed with verification & authorisation.',
  ].join('\n');

  return `https://wa.me/${targetDigits}?text=${encodeURIComponent(text)}`;
}

/**
 * Build a direct WhatsApp link to assist a student with their hostel/PG enquiry.
 */
export function buildStudentAssistWhatsAppUrl({
  studentPhone = '',
  studentName = '',
  hostelName = '',
  city = '',
  sharingPreference = '',
}) {
  const digits = String(studentPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const targetDigits = digits.length === 10 ? `91${digits}` : digits;
  const text = [
    `Hello ${studentName || 'Student'},`,
    `This is WheresMyHostel.com following up on your enquiry for ${hostelName || 'hostel/PG'}${city ? ` (${city})` : ''}${sharingPreference ? ` — ${sharingPreference}` : ''}.`,
    'How can we assist you with your visit or seat booking?',
  ].join('\n');

  return `https://wa.me/${targetDigits}?text=${encodeURIComponent(text)}`;
}

/**
 * Determine whether a contact_messages record is an Owner Subscription Query.
 */
export function isSubscriptionQueryRecord(msg) {
  if (!msg) return false;
  const status = String(msg.status || '');
  const message = String(msg.message || '');
  return (
    message.startsWith(STRUCTURED_PREFIX) ||
    SUBSCRIPTION_STATUSES.includes(status) ||
    status === 'Under Review' ||
    status === 'Approved' ||
    message.includes('Owner Application')
  );
}

/**
 * Serialize structured subscription metadata into contact_messages.message.
 */
export function serializeSubscriptionPayload(meta) {
  return `${STRUCTURED_PREFIX}${JSON.stringify(meta)}`;
}

/**
 * Parse a contact_messages record into unified subscription query fields.
 */
export function parseSubscriptionRecord(msg) {
  const rawMessage = String(msg?.message || '');
  const fallbackBill = calculateSubscriptionBill(
    rawMessage.includes('Standard')
      ? 'Standard'
      : rawMessage.includes('Free')
      ? 'Free Listing'
      : 'Partner PGs / Hostels'
  );

  if (rawMessage.startsWith(STRUCTURED_PREFIX)) {
    try {
      const parsed = JSON.parse(rawMessage.slice(STRUCTURED_PREFIX.length));
      const bill = calculateSubscriptionBill(parsed.plan || fallbackBill.planId);
      return {
        id: msg.id,
        status: msg.status || 'Owner Application',
        createdAt: msg.createdAt || parsed.submittedAt?.split('T')?.[0] || '',
        applicationId: parsed.applicationId || msg.id,
        ownerName: parsed.ownerName || msg.name || '',
        email: parsed.email || msg.email || '',
        phone: parsed.phone || '',
        hostelName: parsed.hostelName || '',
        city: parsed.city || '',
        nearestCollege: parsed.nearestCollege || '',
        totalSeats: Number(parsed.totalSeats) || 0,
        vacantSeats: Number(parsed.vacantSeats) || 0,
        plan: bill.plan.name,
        amountInr: parsed.amountInr ?? bill.subtotalInr,
        gstInr: parsed.gstInr ?? bill.gstInr,
        totalInr: parsed.totalInr ?? bill.totalPayableInr,
        paymentMode: parsed.paymentMode || `WhatsApp (${OWNER_OFFER_CONFIG.whatsappDisplay})`,
        utrNumber: parsed.utrNumber || '',
        paidAmount:
          parsed.paidAmount !== undefined && parsed.paidAmount !== ''
            ? parsed.paidAmount
            : String(parsed.totalInr ?? bill.totalPayableInr),
        paymentDate: parsed.paymentDate || '',
        paymentNote: parsed.paymentNote || '',
        paymentProofName: parsed.paymentProofName || '',
        paymentProofDataUrl: parsed.paymentProofDataUrl || '',
        paymentProofType: parsed.paymentProofType || '',
        finalApprovedAt: parsed.finalApprovedAt || '',
        finalApprovedBy: parsed.finalApprovedBy || '',
        hostelId: parsed.hostelId || '',
        includes: parsed.includes || bill.includes,
        bill,
      };
    } catch {
      // Fallback below
    }
  }

  const idMatch = rawMessage.match(/\[([^\]]+)\]/);
  const planMatch = rawMessage.match(/\(([^)]+)\)/);
  const phoneMatch = rawMessage.match(/Phone:\s*([^\s|]+(?:\s+[^\s|]+)?)/i);
  const seatsMatch = rawMessage.match(/Seats:\s*(\d+)\s*\/\s*(\d+)/i);
  const locStr = String(msg?.locationInfo || '');
  const [hostelPart = '', restLoc = ''] = locStr.split('—').map((s) => s.trim());
  const cityMatch = restLoc.split('(')[0]?.trim() || '';
  const collegeMatch = restLoc.match(/\(Near\s+([^)]+)\)/i)?.[1]?.trim() || '';
  const bill = calculateSubscriptionBill(planMatch?.[1] || fallbackBill.planId);

  return {
    id: msg.id,
    status: msg.status || 'Owner Application',
    createdAt: msg.createdAt || '',
    applicationId: idMatch?.[1] || msg.id,
    ownerName: msg.name || '',
    email: msg.email || '',
    phone: phoneMatch?.[1]?.trim() || '',
    hostelName: hostelPart,
    city: cityMatch,
    nearestCollege: collegeMatch,
    totalSeats: seatsMatch ? Number(seatsMatch[2]) : 0,
    vacantSeats: seatsMatch ? Number(seatsMatch[1]) : 0,
    plan: bill.planId,
    amountInr: bill.subtotalInr,
    gstInr: bill.gstInr,
    totalInr: bill.totalPayableInr,
    paymentMode: `WhatsApp (${OWNER_OFFER_CONFIG.whatsappDisplay})`,
    utrNumber: '',
    paidAmount: String(bill.totalPayableInr),
    paymentDate: '',
    paymentNote: '',
    paymentProofName: '',
    paymentProofDataUrl: '',
    paymentProofType: '',
    finalApprovedAt: '',
    finalApprovedBy: '',
    hostelId: '',
    includes: bill.includes,
    bill,
    legacyMessage: rawMessage,
  };
}
