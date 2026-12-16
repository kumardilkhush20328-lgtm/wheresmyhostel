import { CONTACT_INFO } from '../data/mockData';

/**
 * Format numeric rupee amount in clean Indian numbering format (e.g., ₹11,500)
 */
export function formatINR(amount) {
  const value = Number(amount) || 0;
  return `₹${value.toLocaleString('en-IN')}`;
}

/**
 * Resolve asset paths safely for Cloudflare Pages, localhost, and custom domains.
 */
export function assetUrl(relativePath) {
  if (!relativePath) return '';
  if (
    relativePath.startsWith('http://') ||
    relativePath.startsWith('https://') ||
    relativePath.startsWith('data:') ||
    relativePath.startsWith('blob:')
  ) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}

/**
 * Compute occupancy stats for live bed tracking badges and progress bars.
 */
export function getOccupancyStats(totalSeats, availableSeats) {
  const total = Math.max(1, Number(totalSeats) || 1);
  const available = Math.max(0, Math.min(total, Number(availableSeats) || 0));
  const occupied = total - available;
  const occupiedPercent = Math.round((occupied / total) * 100);

  let status = 'available';
  if (available === 0) status = 'full';
  else if (available <= 5 || occupiedPercent >= 85) status = 'filling-fast';

  return { total, available, occupied, occupiedPercent, status };
}

/**
 * Human-readable label for electricity billing (always separate from room rent).
 */
export function getElectricitySummary(hostel) {
  const mode = hostel.electricityBilling || 'Separate Sub-Meter (Actual Units)';
  if (mode === 'Fixed Monthly Charge (Extra)' && Number(hostel.electricityFixedCharge) > 0) {
    return `Separate: ${formatINR(hostel.electricityFixedCharge)}/mo fixed`;
  }
  if (mode === 'Separate Sub-Meter (Actual Units)' && Number(hostel.electricityUnitRate) > 0) {
    return `Separate Sub-Meter (${formatINR(hostel.electricityUnitRate)}/unit)`;
  }
  if (mode === 'Shared Room Meter Split') {
    return 'Separate: Shared room meter split';
  }
  return 'Charged separately per room meter';
}

/**
 * Human-readable label for hostel mess/food configuration.
 */
export function getMessSummary(hostel) {
  const plan = hostel.messPlanType || 'Room + Food Included';
  const fee = Number(hostel.foodCharges) || 0;
  if (plan === 'Room Only (No Food)') {
    return 'Room Only (No Food / Mess)';
  }
  if (plan === 'Room + Optional Mess') {
    return fee > 0 ? `Optional Mess (+${formatINR(fee)}/mo)` : 'Optional Mess Available';
  }
  return fee > 0 ? `Food Included (+${formatINR(fee)}/mo)` : 'Room + Food Included';
}

/**
 * Transparent monthly and 1st-month move-in breakdown respecting mess plan & separate electricity.
 */
export function computeHostelCosts(hostel, includeOptionalMess = true) {
  const monthlyRent = Number(hostel.monthlyRent) || 0;
  const deposit = Number(hostel.securityDeposit) || 0;
  const plan = hostel.messPlanType || 'Room + Food Included';
  const rawFood = Number(hostel.foodCharges) || 0;

  let messCost = 0;
  if (plan === 'Room + Food Included') {
    messCost = rawFood;
  } else if (plan === 'Room + Optional Mess') {
    messCost = includeOptionalMess ? rawFood : 0;
  }

  const fixedElec =
    hostel.electricityBilling === 'Fixed Monthly Charge (Extra)'
      ? Number(hostel.electricityFixedCharge) || 0
      : 0;

  const monthlyTotal = monthlyRent + messCost + fixedElec;
  const moveInTotal = monthlyTotal + deposit;

  return {
    monthlyRent,
    messPlanType: plan,
    messCost,
    fixedElec,
    electricityLabel: getElectricitySummary(hostel),
    monthlyTotal,
    deposit,
    moveInTotal,
  };
}

/**
 * Build pre-filled WhatsApp enquiry link directly to the WheresMyHostel Admission Team.
 * Direct hostel owner phone numbers are intentionally withheld so every student admission
 * is coordinated by WheresMyHostel's support team.
 */
export function buildStudentTeamContactUrl(hostel, studentName = '') {
  const teamNum = String(CONTACT_INFO.whatsappNumber || '916291798411').replace(/\D/g, '');
  const lines = [
    'Hello WheresMyHostel Admission Team,',
    studentName ? `Student Name: ${studentName}` : 'Student Name: [Write Your Full Name]',
    `Interested Property: ${hostel?.name || 'Verified Hostel'} (${hostel?.type || 'Student Housing'})`,
    `Location: ${hostel?.city || ''}${hostel?.pincode ? ` - ${hostel.pincode}` : ''}, ${hostel?.state || ''}`,
    `Currently Vacant: ${hostel?.availableSeats ?? '—'} beds`,
    'Please assist me with visit scheduling and seat admission (100% free for students).',
  ];
  return `https://wa.me/${teamNum}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const buildWhatsAppOwnerUrl = buildStudentTeamContactUrl;

/**
 * Build WhatsApp share link so students can quickly share a verified listing with parents.
 */
export function buildWhatsAppParentShareUrl(hostel) {
  const costs = computeHostelCosts(hostel, true);
  const text = [
    `*Verified Hostel on ${CONTACT_INFO.domain}*`,
    `Property: ${hostel.name} (${hostel.type})`,
    `Location: ${hostel.city}${hostel.pincode ? ` - ${hostel.pincode}` : ''}, ${hostel.state} (${hostel.distanceKm} km from ${hostel.nearbyCollege})`,
    `Room Rent: ${formatINR(costs.monthlyRent)}/mo`,
    `Mess / Food: ${getMessSummary(hostel)}`,
    `Electricity Bill: ${costs.electricityLabel}`,
    `Refundable Deposit: ${formatINR(costs.deposit)} | Student Fee: ₹0 (Free for Students)`,
    `Vacant Seats: ${hostel.availableSeats}/${hostel.totalSeats}`,
    `Admission Support Desk: ${CONTACT_INFO.phoneDisplay}`,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Sanitize numeric text inputs cleanly so '0' clears instead of sticking on backspace.
 */
export function sanitizeNumericInput(rawValue, allowDecimal = false) {
  const str = String(rawValue ?? '');
  if (!allowDecimal) {
    const digits = str.replace(/[^\d]/g, '');
    if (!digits) return '';
    return digits.replace(/^0+(?=\d)/, '');
  }
  const cleaned = str.replace(/[^\d.]/g, '');
  if (!cleaned) return '';
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) {
    return cleaned.replace(/^0+(?=\d)/, '');
  }
  const intPart = cleaned.slice(0, dotIdx).replace(/^0+(?=\d)/, '') || '0';
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '');
  return `${intPart}.${decPart}`;
}

/**
 * Determine subscription priority rank (Paid plans first, Free Listing second).
 */
export function getSubscriptionPriorityRank(hostel) {
  const plan = String(hostel?.listingPlan || hostel?.coords?.listingPlan || '').toLowerCase();
  if (
    plan.includes('partner') ||
    plan.includes('pioneer') ||
    plan.includes('campus') ||
    plan.includes('founding') ||
    plan.includes('standard') ||
    plan.includes('paid')
  ) {
    return 2;
  }
  return 1;
}

/**
 * Match a hostel against a student's college / campus keyword query.
 * Supports multi-word queries (e.g., "Allen Kota", "IIT Delhi", "IISER Kalyani")
 * across the listed nearby college, hostel name, city, district, and address.
 */
export function matchesCollegeKeyword(hostel, rawQuery) {
  const query = String(rawQuery || '').trim().toLowerCase();
  if (!query) return true;

  const nearbyCollege = String(hostel?.nearbyCollege || '').toLowerCase();
  if (nearbyCollege.includes(query)) return true;

  const haystack = [
    hostel?.nearbyCollege,
    hostel?.name,
    hostel?.city,
    hostel?.district,
    hostel?.state,
    hostel?.pincode,
    hostel?.address,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (haystack.includes(query)) return true;

  const tokens = query.split(/[\s,./-]+/).filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => haystack.includes(tok));
}

/**
 * Extract unique college/campus suggestions from verified hostels and quick hub pills.
 */
export function getCollegeSuggestions(hostels = [], extraCampusNames = []) {
  const seen = new Set();
  const list = [];

  for (const h of hostels || []) {
    const val = String(h?.nearbyCollege || '').trim();
    if (val && !seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      list.push(val);
    }
  }

  for (const name of extraCampusNames || []) {
    const val = String(name || '').trim();
    if (val && !seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      list.push(val);
    }
  }

  return list;
}

/**
 * Sort verified hostels by owner subscription priority, college relevance/proximity, then rating.
 */
export function sortHostelsBySubscriptionPriority(hostels, collegeQuery = '') {
  const cq = String(collegeQuery || '').trim().toLowerCase();
  return [...(hostels || [])].sort((a, b) => {
    const rankDiff = getSubscriptionPriorityRank(b) - getSubscriptionPriorityRank(a);
    if (rankDiff !== 0) return rankDiff;
    if (cq) {
      const aDirect = String(a?.nearbyCollege || '').toLowerCase().includes(cq) ? 1 : 0;
      const bDirect = String(b?.nearbyCollege || '').toLowerCase().includes(cq) ? 1 : 0;
      if (bDirect !== aDirect) return bDirect - aDirect;
      const distDiff = (Number(a?.distanceKm) || 99) - (Number(b?.distanceKm) || 99);
      if (Math.abs(distDiff) > 0.05) return distDiff;
    }
    const ratingDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
    if (ratingDiff !== 0) return ratingDiff;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}
