import { jsonResponse, mapUserRow, verifyAdminRequest } from './_utils';

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (['approve', 'reject', 'purge'].includes(action)) {
      const isAdmin = await verifyAdminRequest(request, env);
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: 'Admin sign-in required for KYC actions.' }, 401);
      }
    }

    if (action === 'submit') {
      const { userId, isManager, documents } = body;
      await env.DB.prepare(
        `UPDATE users
         SET is_manager = ?, verification_status = 'Pending', admin_feedback = '', documents_json = ?
         WHERE id = ?`
      )
        .bind(isManager ? 1 : 0, JSON.stringify(documents || {}), userId)
        .run();

      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
      return jsonResponse({ ok: true, user: mapUserRow(updated) });
    }

    if (action === 'approve' || action === 'reject') {
      const { ownerId, adminName, reason, temporaryApproved } = body;
      const status =
        action === 'approve'
          ? temporaryApproved
            ? 'Temporary Verified'
            : 'Verified'
          : 'Rejected';
      const feedback =
        action === 'approve'
          ? temporaryApproved
            ? 'Residence Certificate (Temporary) verified by Admin.'
            : 'Residence Certificate & Government ID PDF approved by Admin.'
          : reason || 'Please upload clear Residence Certificate (Photo + PDF) and valid Gov ID PDF.';

      await env.DB.prepare('UPDATE users SET verification_status = ?, admin_feedback = ? WHERE id = ?')
        .bind(status, feedback, ownerId)
        .run();

      const hostelStatus = action === 'approve' ? 'Verified' : 'Rejected';
      await env.DB.prepare(
        'UPDATE hostels SET verification_status = ?, admin_rejection_reason = ? WHERE owner_id = ?'
      )
        .bind(hostelStatus, action === 'reject' ? feedback : '', ownerId)
        .run();

      const logAction =
        action === 'approve'
          ? `Approved Owner (${ownerId}) [${status}] and published listings.`
          : `Rejected Owner (${ownerId}) verification. Reason: ${feedback}`;

      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          logAction,
          adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();

      return jsonResponse({ ok: true, status, feedback });
    }

    if (action === 'purge' || action === 'withdraw') {
      const { ownerId, adminName } = body;
      const isWithdraw = action === 'withdraw';
      const row = await env.DB.prepare('SELECT documents_json FROM users WHERE id = ?')
        .bind(ownerId)
        .first();
      const docs = row?.documents_json ? JSON.parse(row.documents_json) : {};
      const label = isWithdraw ? '[WITHDRAWN BY OWNER - DPDP ACT]' : '[PURGED PER RETENTION POLICY]';
      const purged = {
        ...docs,
        ownerPhotoDataUrl: '',
        ownerPhotoName: label,
        residencePdfDataUrl: '',
        residencePdfName: label,
        idPdfDataUrl: '',
        idPdfName: label,
        managerAuthDataUrl: '',
        consentGiven: isWithdraw ? false : Boolean(docs.consentGiven),
      };

      if (isWithdraw) {
        await env.DB.prepare(
          `UPDATE users
           SET documents_json = ?, verification_status = 'Pending', admin_feedback = 'KYC consent withdrawn by owner.'
           WHERE id = ?`
        )
          .bind(JSON.stringify(purged), ownerId)
          .run();
        await env.DB.prepare('UPDATE hostels SET verification_status = ? WHERE owner_id = ?')
          .bind('Pending', ownerId)
          .run();
      } else {
        await env.DB.prepare('UPDATE users SET documents_json = ? WHERE id = ?')
          .bind(JSON.stringify(purged), ownerId)
          .run();
      }

      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          isWithdraw
            ? `Owner (${ownerId}) withdrew KYC consent and erased raw KYC documents (DPDP Act).`
            : `Purged raw KYC files for Owner (${ownerId}) per retention policy.`,
          isWithdraw ? 'DPDP Automated Compliance' : adminName || 'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();

      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(ownerId).first();
      return jsonResponse({ ok: true, user: mapUserRow(updated) });
    }

    return jsonResponse({ ok: false, error: 'Unsupported KYC action.' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}
