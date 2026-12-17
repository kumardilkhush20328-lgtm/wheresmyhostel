import {
  containsOffPlatformContact,
  jsonResponse,
  parseEnquiryReplyField,
  serializeEnquiryReplyField,
  verifyAdminRequest,
} from './_utils';

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const body = await request.json();
    const { type } = body;

    if (['enquiry-delete', 'chat-delete', 'delete-enquiry'].includes(type)) {
      return jsonResponse(
        {
          ok: false,
          error: 'Queries and on-website chat history cannot be deleted by students or hostel owners.',
        },
        403
      );
    }

    if (['feedback-resolve', 'contact-resolve', 'subscription-update'].includes(type)) {
      const isAdmin = await verifyAdminRequest(request, env);
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
      }
    }

    if (type === 'enquiry-create') {
      const e = body.enquiry;
      if (containsOffPlatformContact(e?.message)) {
        return jsonResponse(
          {
            ok: false,
            error:
              'Please keep all queries inside WheresMyHostel.com — phone numbers, emails, and WhatsApp links are blocked inside query notes.',
          },
          400
        );
      }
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

    if (type === 'enquiry-chat') {
      const { enquiryId, senderRole, senderName, userId, text, adminName } = body;
      const cleanText = String(text || '').trim();
      if (!enquiryId || !cleanText || !['student', 'owner', 'admin'].includes(senderRole)) {
        return jsonResponse({ ok: false, error: 'Valid enquiry ID, role, and message text required.' }, 400);
      }

      const existing = await env.DB.prepare('SELECT * FROM enquiries WHERE id = ?')
        .bind(enquiryId)
        .first();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Query not found.' }, 404);
      }

      if (senderRole === 'admin') {
        const isAdmin = await verifyAdminRequest(request, env);
        if (!isAdmin) {
          return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
        }
      } else {
        if (senderRole === 'student' && existing.student_id !== userId) {
          return jsonResponse({ ok: false, error: 'Unauthorized student chat attempt.' }, 403);
        }
        if (senderRole === 'owner' && existing.owner_id !== userId) {
          return jsonResponse({ ok: false, error: 'Unauthorized owner chat attempt.' }, 403);
        }
        if (containsOffPlatformContact(cleanText)) {
          return jsonResponse(
            {
              ok: false,
              error:
                'All PG & Student chat stays on WheresMyHostel.com only. Phone numbers, emails, and external chat links are blocked.',
            },
            400
          );
        }
      }

      const parsed = parseEnquiryReplyField(existing.owner_reply);
      const nextMessages = [
        ...parsed.messages,
        {
          id: `msg-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
          senderRole,
          senderName:
            senderRole === 'admin'
              ? adminName || 'WheresMyHostel Team'
              : String(senderName || (senderRole === 'owner' ? 'PG / Hostel' : 'Student')),
          text: cleanText,
          timestamp: new Date().toISOString(),
        },
      ];
      const nextSerialized = serializeEnquiryReplyField({
        outcome: parsed.outcome,
        messages: nextMessages,
      });

      let nextStatus = existing.status || 'Pending';
      if (nextStatus === 'Pending' && senderRole === 'owner') nextStatus = 'PG Replied';
      if (nextStatus === 'Pending' && senderRole === 'admin') nextStatus = 'Team Contacted';

      await env.DB.prepare('UPDATE enquiries SET status = ?, owner_reply = ? WHERE id = ?')
        .bind(nextStatus, nextSerialized, enquiryId)
        .run();

      if (senderRole === 'admin') {
        await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
          .bind(
            `log-${Date.now()}`,
            `Team replied in query chat (${enquiryId}): ${cleanText.slice(0, 140)}`,
            adminName || 'WheresMyHostel Admin',
            new Date().toISOString()
          )
          .run();
      }

      return jsonResponse({ ok: true, status: nextStatus, ownerReply: nextSerialized });
    }

    if (type === 'enquiry-reply') {
      const { enquiryId, status, ownerReply, updatedByAdmin, adminName, userId } = body;
      if (!enquiryId || !status) {
        return jsonResponse({ ok: false, error: 'Enquiry ID and status are required.' }, 400);
      }

      const existing = await env.DB.prepare('SELECT * FROM enquiries WHERE id = ?')
        .bind(enquiryId)
        .first();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Query not found.' }, 404);
      }

      if (updatedByAdmin) {
        const isAdmin = await verifyAdminRequest(request, env);
        if (!isAdmin) {
          return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
        }
      } else {
        if (userId && existing.owner_id !== userId) {
          return jsonResponse({ ok: false, error: 'Unauthorized query status update.' }, 403);
        }
        if (containsOffPlatformContact(ownerReply)) {
          return jsonResponse(
            {
              ok: false,
              error:
                'All queries must stay inside WheresMyHostel.com. Phone numbers, emails, and external links cannot be sent.',
            },
            400
          );
        }
      }

      const parsed = parseEnquiryReplyField(existing.owner_reply);
      const nextSerialized = serializeEnquiryReplyField({
        outcome: String(ownerReply || '').trim(),
        messages: parsed.messages,
      });

      await env.DB.prepare('UPDATE enquiries SET status = ?, owner_reply = ? WHERE id = ?')
        .bind(status, nextSerialized, enquiryId)
        .run();

      if (updatedByAdmin) {
        await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
          .bind(
            `log-${Date.now()}`,
            `Updated student query (${enquiryId}) -> [${status}]${ownerReply ? `: ${String(ownerReply).slice(0, 140)}` : ''}`,
            adminName || 'WheresMyHostel Admin',
            new Date().toISOString()
          )
          .run();
      }
      return jsonResponse({ ok: true, status, ownerReply: nextSerialized });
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
