export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export async function hashPassword(password) {
  const bytes = new TextEncoder().encode(String(password || ''));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function importHmacKey(secret) {
  const keyBytes = new TextEncoder().encode(String(secret || ''));
  return crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function signAdminToken(email, secret) {
  if (!secret) return '';
  const payload = {
    email: String(email || '').trim().toLowerCase(),
    role: 'admin',
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyAdminRequest(request, env) {
  const secret = env?.ADMIN_PASSKEY;
  if (!secret) return false;
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !token.includes('.')) return false;

  try {
    const [payloadB64, sigB64] = token.split('.');
    if (!payloadB64 || !sigB64) return false;
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return false;

    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    const expectedEmail = String(env.ADMIN_EMAIL || 'wheresmyhostel@gmail.com')
      .trim()
      .toLowerCase();
    return (
      decoded?.role === 'admin' &&
      decoded?.email === expectedEmail &&
      Number(decoded?.exp) > Date.now()
    );
  } catch {
    return false;
  }
}

export function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp || row.phone,
    role: row.role,
    college: row.college || '',
    phoneVerified: Boolean(row.phone_verified),
    isManager: Boolean(row.is_manager),
    verificationStatus: row.verification_status || 'Pending',
    adminFeedback: row.admin_feedback || '',
    favorites: safeJsonParse(row.favorites_json, []),
    documents: safeJsonParse(row.documents_json, {}),
    dpdpConsent: Boolean(row.dpdp_consent),
    dpdpConsentAt: row.dpdp_consent_at || '',
    createdAt: row.created_at,
  };
}

export function mapHostelRow(row) {
  const coordsObj = safeJsonParse(row.coords_json, { x: 50, y: 48 });
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    name: row.name,
    type: row.type,
    state: row.state,
    district: row.district || '',
    city: row.city,
    pincode: row.pincode || '',
    address: row.address,
    mapsUrl: row.maps_url || '',
    coords: {
      x: Number(coordsObj?.x) || 50,
      y: Number(coordsObj?.y) || 48,
    },
    listingPlan: coordsObj?.listingPlan || 'Free Listing',
    subscriptionStatus: coordsObj?.subscriptionStatus || '',
    paymentProofRef: coordsObj?.paymentProofRef || '',
    finalApprovedAt: coordsObj?.finalApprovedAt || '',
    nearbyCollege: row.nearby_college,
    distanceKm: Number(row.distance_km) || 0.5,
    totalSeats: Number(row.total_seats) || 0,
    availableSeats: Number(row.available_seats) || 0,
    monthlyRent: Number(row.monthly_rent) || 0,
    securityDeposit: Number(row.security_deposit) || 0,
    messPlanType: row.mess_plan_type || 'Room + Food Included',
    foodCharges: Number(row.food_charges) || 0,
    mealType: row.meal_type || '',
    electricityBilling: row.electricity_billing || 'Separate Sub-Meter (Actual Units)',
    electricityUnitRate: Number(row.electricity_unit_rate) || 0,
    electricityFixedCharge: Number(row.electricity_fixed_charge) || 0,
    curfew: row.curfew || '',
    videoTourAvailable: Boolean(row.video_tour_available),
    sharingTypes: safeJsonParse(row.sharing_types_json, []),
    facilities: safeJsonParse(row.facilities_json, []),
    rules: row.rules || '',
    description: row.description || '',
    photos: safeJsonParse(row.photos_json, []),
    verificationStatus: row.verification_status || 'Pending',
    adminRejectionReason: row.admin_rejection_reason || '',
    rating: Number(row.rating) || 5.0,
    reviewCount: Number(row.review_count) || 0,
    createdAt: row.created_at,
  };
}

const CHAT_PREFIX = '__WMH_CHAT__:';

export function containsOffPlatformContact(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return false;
  const compactDigits = text.replace(/[\s\-().+]/g, '');
  if (/(?:91)?[6-9]\d{9}/.test(compactDigits)) return true;
  if (/\d{10,}/.test(compactDigits)) return true;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) return true;
  if (/(wa\.me|whatsapp\.com|t\.me|telegram\.me)/i.test(text)) return true;
  return false;
}

export function parseEnquiryReplyField(rawReply) {
  const raw = String(rawReply || '');
  if (raw.startsWith(CHAT_PREFIX)) {
    const parsed = safeJsonParse(raw.slice(CHAT_PREFIX.length), null);
    if (parsed && typeof parsed === 'object') {
      return {
        outcome: String(parsed.outcome || ''),
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      };
    }
  }
  return {
    outcome: raw.trim(),
    messages: [],
  };
}

export function serializeEnquiryReplyField({ outcome = '', messages = [] }) {
  return `${CHAT_PREFIX}${JSON.stringify({
    outcome: String(outcome || '').trim(),
    messages,
  })}`;
}
