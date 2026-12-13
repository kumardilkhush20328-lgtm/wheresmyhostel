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
