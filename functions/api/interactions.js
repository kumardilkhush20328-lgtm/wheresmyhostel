import { jsonResponse, verifyAdminRequest } from './_utils';

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const body = await request.json();
    const { type } = body;

    if (['feedback-resolve', 'contact-resolve', 'subscription-update'].includes(type)) {
      const isAdmin = await verifyAdminRequest(request, env);
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
      }
    }

    if (type === 'enquiry-create') {
      const e = body.enquiry;
      await env.DB.prepare(
        `INSERT INTO enquiries (id, hostel_id, hostel_name, owner_id, student_id, student_name, student_phone, sharing_preference, visit_type, move_in_date, message, status, owner_reply, dpdp_consent, dpdp_consent_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          e.id,
          e.hostelId,
          e.hostelName,
          e.ownerId,
          e.studentId,
          e.studentName,
          e.studentPhone,
          e.sharingPreference,
          e.visitType || '',
          e.moveInDate || '',
          e.message || '',
          e.status || 'Pending',
          e.ownerReply || '',
          e.dpdpConsent === false ? 0 : 1,
          e.dpdpConsentAt || new Date().toISOString(),
          e.createdAt
        )
        .run();
      return jsonResponse({ ok: true });
    }

    if (type === 'enquiry-reply') {
      const { enquiryId, status, ownerReply, updatedByAdmin, adminName } = body;
      if (!enquiryId || !status) {
        return jsonResponse({ ok: false, error: 'Enquiry ID and status are required.' }, 400);
      }
      await env.DB.prepare('UPDATE enquiries SET status = ?, owner_reply = ? WHERE id = ?')
        .bind(status, String(ownerReply || ''), enquiryId)
        .run();

      if (updatedByAdmin && (await verifyAdminRequest(request, env))) {
        await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
          .bind(
            `log-${Date.now()}`,
            `Updated student query (${enquiryId}) -> [${status}]${ownerReply ? `: ${String(ownerReply).slice(0, 140)}` : ''}`,
            adminName || 'WheresMyHostel Admin',
            new Date().toISOString()
          )
          .run();
      }
      return jsonResponse({ ok: true, status, ownerReply: String(ownerReply || '') });
    }

    if (type === 'review-create') {
      const r = body.review;
      await env.DB.prepare(
        'INSERT INTO reviews (id, hostel_id, student_name, college, rating, comment, date) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(r.id, r.hostelId, r.studentName, r.college || '', Number(r.rating), r.comment, r.date)
        .run();

      await env.DB.prepare('UPDATE hostels SET rating = ?, review_count = ? WHERE id = ?')
        .bind(Number(body.nextRating), Number(body.nextReviewCount), r.hostelId)
        .run();
      return jsonResponse({ ok: true });
    }

    if (type === 'feedback-create') {
      const f = body.feedback;
      await env.DB.prepare(
        'INSERT INTO feedbacks (id, user_type, rating, category, message, email, status, dpdp_consent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          f.id,
          f.userType,
          Number(f.rating),
          f.category,
          f.message,
          f.email || '',
          f.status || 'New',
          f.dpdpConsent === false ? 0 : 1,
          f.createdAt
        )
        .run();
      return jsonResponse({ ok: true });
    }

    if (type === 'feedback-resolve') {
      await env.DB.prepare('UPDATE feedbacks SET status = ? WHERE id = ?')
        .bind('Resolved', body.feedbackId)
        .run();
      return jsonResponse({ ok: true });
    }

    if (type === 'contact-create') {
      const c = body.contact;
      const safeStatus = c.status === 'Owner Application' ? 'Owner Application' : 'New';
      await env.DB.prepare(
        'INSERT INTO contact_messages (id, name, email, location_info, message, status, dpdp_consent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          c.id,
          c.name,
          c.email,
          c.locationInfo,
          c.message,
          safeStatus,
          c.dpdpConsent === false ? 0 : 1,
          c.createdAt
        )
        .run();
      return jsonResponse({ ok: true });
    }

    if (type === 'contact-resolve') {
      const allowed = new Set([
        'New',
        'Owner Application',
        'WhatsApp Contacted',
        'Payment Proof Uploaded',
        'Final Approved',
        'Under Review',
        'Approved',
        'Resolved',
        'Rejected',
      ]);
      const nextStatus = allowed.has(body.status) ? body.status : 'Resolved';
      await env.DB.prepare('UPDATE contact_messages SET status = ? WHERE id = ?')
        .bind(nextStatus, body.contactId)
        .run();
      return jsonResponse({ ok: true, status: nextStatus });
    }

    if (type === 'subscription-update') {
      const allowed = new Set([
        'Owner Application',
        'WhatsApp Contacted',
        'Payment Proof Uploaded',
        'Final Approved',
        'Rejected',
      ]);
      const nextStatus = allowed.has(body.status) ? body.status : 'Payment Proof Uploaded';
      await env.DB.prepare('UPDATE contact_messages SET status = ?, message = ? WHERE id = ?')
        .bind(nextStatus, String(body.message || ''), body.contactId)
        .run();

      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          body.auditAction || `Updated subscription (${body.contactId}) status to ${nextStatus}`,
          body.adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();

      return jsonResponse({ ok: true, status: nextStatus });
    }

    return jsonResponse({ ok: false, error: 'Unsupported interaction type.' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}
