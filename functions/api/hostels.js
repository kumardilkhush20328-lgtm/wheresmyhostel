import { jsonResponse, verifyAdminRequest } from './_utils';

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const body = await request.json();
    const { action, hostel, hostelId, availableSeats, verificationStatus, adminName } = body;

    if (['moderate', 'update-plan', 'delete-many'].includes(action)) {
      const isAdmin = await verifyAdminRequest(request, env);
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
      }
    }

    if (action === 'upsert' && hostel) {
      await env.DB.prepare(
        `INSERT INTO hostels (
          id, owner_id, owner_name, phone, whatsapp, email, name, type, state, district, city,
          pincode, address, maps_url, coords_json, nearby_college, distance_km, total_seats, available_seats,
          monthly_rent, security_deposit, mess_plan_type, food_charges, meal_type,
          electricity_billing, electricity_unit_rate, electricity_fixed_charge,
          curfew, video_tour_available, sharing_types_json, facilities_json, rules, description,
          photos_json, verification_status, admin_rejection_reason, rating, review_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name=excluded.name, type=excluded.type, state=excluded.state, district=excluded.district,
          city=excluded.city, pincode=excluded.pincode, address=excluded.address, maps_url=excluded.maps_url,
          coords_json=excluded.coords_json,
          nearby_college=excluded.nearby_college, distance_km=excluded.distance_km,
          total_seats=excluded.total_seats, available_seats=excluded.available_seats,
          monthly_rent=excluded.monthly_rent, security_deposit=excluded.security_deposit,
          mess_plan_type=excluded.mess_plan_type, food_charges=excluded.food_charges,
          meal_type=excluded.meal_type, electricity_billing=excluded.electricity_billing,
          electricity_unit_rate=excluded.electricity_unit_rate,
          electricity_fixed_charge=excluded.electricity_fixed_charge,
          curfew=excluded.curfew, video_tour_available=excluded.video_tour_available,
          sharing_types_json=excluded.sharing_types_json, facilities_json=excluded.facilities_json,
          rules=excluded.rules, description=excluded.description, photos_json=excluded.photos_json,
          verification_status=excluded.verification_status`
      )
        .bind(
          hostel.id,
          hostel.ownerId,
          hostel.ownerName,
          hostel.phone,
          hostel.whatsapp || '',
          hostel.email || '',
          hostel.name,
          hostel.type,
          hostel.state,
          hostel.district || '',
          hostel.city,
          String(hostel.pincode || '').replace(/\D/g, '').slice(0, 6),
          hostel.address,
          hostel.mapsUrl || '',
          JSON.stringify({
            x: hostel.coords?.x ?? 50,
            y: hostel.coords?.y ?? 48,
            listingPlan: hostel.listingPlan || 'Free Listing',
            subscriptionStatus: hostel.subscriptionStatus || '',
            paymentProofRef: hostel.paymentProofRef || '',
            finalApprovedAt: hostel.finalApprovedAt || '',
          }),
          hostel.nearbyCollege,
          Number(hostel.distanceKm) || 0.5,
          Number(hostel.totalSeats) || 0,
          Number(hostel.availableSeats) || 0,
          Number(hostel.monthlyRent) || 0,
          Number(hostel.securityDeposit) || 0,
          hostel.messPlanType || 'Room + Food Included',
          Number(hostel.foodCharges) || 0,
          hostel.mealType || '',
          hostel.electricityBilling || 'Separate Sub-Meter (Actual Units)',
          Number(hostel.electricityUnitRate) || 0,
          Number(hostel.electricityFixedCharge) || 0,
          hostel.curfew || '',
          hostel.videoTourAvailable ? 1 : 0,
          JSON.stringify(hostel.sharingTypes || []),
          JSON.stringify(hostel.facilities || []),
          hostel.rules || '',
          hostel.description || '',
          JSON.stringify(hostel.photos || []),
          hostel.verificationStatus || 'Pending',
          hostel.adminRejectionReason || '',
          Number(hostel.rating) || 5.0,
          Number(hostel.reviewCount) || 0,
          hostel.createdAt || new Date().toISOString()
        )
        .run();

      return jsonResponse({ ok: true });
    }

    if (action === 'update-seats') {
      await env.DB.prepare('UPDATE hostels SET available_seats = ? WHERE id = ?')
        .bind(Number(availableSeats) || 0, hostelId)
        .run();
      return jsonResponse({ ok: true });
    }

    if (action === 'moderate') {
      await env.DB.prepare('UPDATE hostels SET verification_status = ? WHERE id = ?')
        .bind(verificationStatus, hostelId)
        .run();
      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          `Updated hostel (${hostelId}) status to ${verificationStatus}`,
          adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();
      return jsonResponse({ ok: true });
    }

    if (action === 'update-plan') {
      const existing = await env.DB.prepare('SELECT coords_json FROM hostels WHERE id = ?')
        .bind(hostelId)
        .first();
      let coordsObj = { x: 50, y: 48 };
      try {
        if (existing?.coords_json) coordsObj = JSON.parse(existing.coords_json);
      } catch {
        coordsObj = { x: 50, y: 48 };
      }
      const nextCoords = {
        ...coordsObj,
        listingPlan: body.listingPlan || coordsObj.listingPlan || 'Free Listing',
        subscriptionStatus: body.subscriptionStatus || coordsObj.subscriptionStatus || '',
        paymentProofRef: body.paymentProofRef || coordsObj.paymentProofRef || '',
        finalApprovedAt: body.finalApprovedAt || coordsObj.finalApprovedAt || '',
      };
      await env.DB.prepare('UPDATE hostels SET coords_json = ? WHERE id = ?')
        .bind(JSON.stringify(nextCoords), hostelId)
        .run();
      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          `Activated subscription plan (${nextCoords.listingPlan}) for hostel (${hostelId}) [${nextCoords.subscriptionStatus || 'Updated'}]`,
          adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();
      return jsonResponse({ ok: true });
    }

    if (action === 'delete') {
      // Retain enquiries & website chat history so Admin can always audit past student queries
      await env.DB.prepare('DELETE FROM reviews WHERE hostel_id = ?').bind(hostelId).run();
      await env.DB.prepare('DELETE FROM hostels WHERE id = ?').bind(hostelId).run();
      return jsonResponse({ ok: true });
    }

    if (action === 'delete-many') {
      const hostelIds = Array.isArray(body.hostelIds) ? body.hostelIds.filter(Boolean) : [];
      if (hostelIds.length === 0) {
        return jsonResponse({ ok: false, error: 'No hostel IDs selected.' }, 400);
      }
      for (const hid of hostelIds) {
        await env.DB.prepare('DELETE FROM enquiries WHERE hostel_id = ?').bind(hid).run();
        await env.DB.prepare('DELETE FROM reviews WHERE hostel_id = ?').bind(hid).run();
        await env.DB.prepare('DELETE FROM hostels WHERE id = ?').bind(hid).run();
      }
      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          `Admin deleted ${hostelIds.length} hostel/PG listing(s): ${hostelIds.join(', ')}`,
          adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();
      return jsonResponse({ ok: true, deletedIds: hostelIds });
    }

    return jsonResponse({ ok: false, error: 'Unsupported hostel action.' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}
