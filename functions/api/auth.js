import { hashPassword, jsonResponse, mapUserRow, signAdminToken, verifyAdminRequest } from './_utils';

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'register') {
      const { name, email, phone, password, role, college, dpdpConsent, dpdpConsentAt } = body;
      if (!name || !email || !phone || !password || !['student', 'owner'].includes(role)) {
        return jsonResponse({ ok: false, error: 'All required fields must be filled.' }, 400);
      }
      if (!dpdpConsent) {
        return jsonResponse(
          { ok: false, error: 'Explicit DPDP Act consent is required before account creation.' },
          400
        );
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
        .bind(normalizedEmail)
        .first();
      if (existing) {
        return jsonResponse({ ok: false, error: 'An account with this email already exists.' }, 409);
      }

      const userId = `${role}-${crypto.randomUUID().slice(0, 8)}`;
      const passwordHash = await hashPassword(password);
      const createdAt = new Date().toISOString().split('T')[0];
      const consentTimestamp = dpdpConsentAt || new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO users (id, name, email, phone, whatsapp, password_hash, role, college, phone_verified, verification_status, dpdp_consent, dpdp_consent_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?, ?)`
      )
        .bind(
          userId,
          name.trim(),
          normalizedEmail,
          phone.trim(),
          phone.trim(),
          passwordHash,
          role,
          college || '',
          role === 'owner' ? 'Pending' : 'Active',
          consentTimestamp,
          createdAt
        )
        .run();

      const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
      return jsonResponse({ ok: true, user: mapUserRow(row) }, 201);
    }

    if (action === 'login') {
      const { email, password, role } = body;
      const normalizedEmail = String(email || '').trim().toLowerCase();

      if (role === 'admin') {
        const expectedPasskey = env.ADMIN_PASSKEY;
        const expectedEmail = String(env.ADMIN_EMAIL || 'wheresmyhostel@gmail.com').trim().toLowerCase();
        if (!expectedPasskey) {
          return jsonResponse(
            {
              ok: false,
              error: 'ADMIN_PASSKEY environment variable is not configured on Cloudflare Pages.',
            },
            500
          );
        }
        if (normalizedEmail !== expectedEmail || password !== expectedPasskey) {
          return jsonResponse({ ok: false, error: 'Invalid admin email or passkey.' }, 401);
        }

        let adminRow = await env.DB.prepare('SELECT * FROM users WHERE role = ? LIMIT 1')
          .bind('admin')
          .first();
        if (!adminRow) {
          const adminId = 'admin-primary';
          const hash = await hashPassword(expectedPasskey);
          await env.DB.prepare(
            `INSERT INTO users (id, name, email, phone, whatsapp, password_hash, role, phone_verified, verification_status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'admin', 1, 'Verified', ?)`
          )
            .bind(
              adminId,
              'WheresMyHostel Admin',
              expectedEmail,
              '+91 6291798411',
              '+91 6291798411',
              hash,
              new Date().toISOString().split('T')[0]
            )
            .run();
          adminRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(adminId).first();
        } else if (adminRow.phone !== '+91 6291798411' || adminRow.whatsapp !== '+91 6291798411') {
          await env.DB.prepare('UPDATE users SET phone = ?, whatsapp = ? WHERE id = ?')
            .bind('+91 6291798411', '+91 6291798411', adminRow.id)
            .run();
          adminRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(adminRow.id).first();
        }
        const adminToken = await signAdminToken(expectedEmail, expectedPasskey);
        return jsonResponse({ ok: true, user: mapUserRow(adminRow), adminToken });
      }

      const row = await env.DB.prepare('SELECT * FROM users WHERE email = ? AND role = ?')
        .bind(normalizedEmail, role)
        .first();
      if (!row) {
        return jsonResponse({ ok: false, error: 'Account not found for selected role.' }, 404);
      }

      const incomingHash = await hashPassword(password);
      if (row.password_hash !== incomingHash) {
        return jsonResponse({ ok: false, error: 'Incorrect password.' }, 401);
      }

      return jsonResponse({ ok: true, user: mapUserRow(row) });
    }

    if (action === 'update-favorites') {
      const { userId, favorites } = body;
      await env.DB.prepare('UPDATE users SET favorites_json = ? WHERE id = ?')
        .bind(JSON.stringify(favorites || []), userId)
        .run();
      return jsonResponse({ ok: true });
    }

    if (action === 'update-profile') {
      const { userId, name, phone, college } = body;
      if (!userId || !name || !phone) {
        return jsonResponse({ ok: false, error: 'Name and phone are required.' }, 400);
      }
      await env.DB.prepare(
        'UPDATE users SET name = ?, phone = ?, whatsapp = ?, college = ? WHERE id = ?'
      )
        .bind(name.trim(), phone.trim(), phone.trim(), (college || '').trim(), userId)
        .run();

      await env.DB.prepare(
        'UPDATE hostels SET owner_name = ?, phone = ?, whatsapp = ? WHERE owner_id = ?'
      )
        .bind(name.trim(), phone.trim(), phone.trim().replace(/\D/g, ''), userId)
        .run();

      const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
      return jsonResponse({ ok: true, user: mapUserRow(updated) });
    }

    if (action === 'erase-account') {
      const { userId } = body;
      const existing = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?')
        .bind(userId)
        .first();
      if (!existing) {
        return jsonResponse({ ok: false, error: 'Account not found.' }, 404);
      }
      if (existing.role === 'admin') {
        return jsonResponse({ ok: false, error: 'Primary admin account cannot be self-erased.' }, 403);
      }

      await env.DB.prepare('DELETE FROM enquiries WHERE student_id = ? OR owner_id = ?')
        .bind(userId, userId)
        .run();
      await env.DB.prepare('DELETE FROM hostels WHERE owner_id = ?').bind(userId).run();
      await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          `User-initiated DPDP Act Right to Erasure completed for account (${userId}).`,
          'DPDP Automated Compliance',
          new Date().toISOString()
        )
        .run();

      return jsonResponse({ ok: true });
    }

    if (action === 'admin-delete-users') {
      const authorized = await verifyAdminRequest(request, env);
      if (!authorized) {
        return jsonResponse({ ok: false, error: 'Unauthorized: Valid Admin session required.' }, 401);
      }
      const userIds = Array.isArray(body.userIds) ? body.userIds.filter(Boolean) : [];
      if (userIds.length === 0) {
        return jsonResponse({ ok: false, error: 'No account IDs selected.' }, 400);
      }

      const deletedIds = [];
      for (const uid of userIds) {
        const targetRow = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?')
          .bind(uid)
          .first();
        if (!targetRow || targetRow.role === 'admin') continue;
        await env.DB.prepare('DELETE FROM enquiries WHERE student_id = ? OR owner_id = ?')
          .bind(uid, uid)
          .run();
        await env.DB.prepare('DELETE FROM hostels WHERE owner_id = ?').bind(uid).run();
        await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid).run();
        deletedIds.push(uid);
      }

      if (deletedIds.length > 0) {
        await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
          .bind(
            `log-${Date.now()}`,
            `Admin deleted ${deletedIds.length} account ID(s): ${deletedIds.join(', ')}`,
            body.adminName || 'WheresMyHostel Admin',
            new Date().toISOString()
          )
          .run();
      }

      return jsonResponse({ ok: true, deletedIds });
    }

    if (action === 'launch-reset') {
      const { adminEmail, adminPasskey, includeOwners = true } = body;
      const expectedPasskey = env.ADMIN_PASSKEY;
      const expectedEmail = String(env.ADMIN_EMAIL || 'wheresmyhostel@gmail.com')
        .trim()
        .toLowerCase();
      if (!expectedPasskey) {
        return jsonResponse(
          { ok: false, error: 'ADMIN_PASSKEY is not configured on Cloudflare Pages.' },
          500
        );
      }
      if (
        String(adminEmail || '').trim().toLowerCase() !== expectedEmail ||
        adminPasskey !== expectedPasskey
      ) {
        return jsonResponse(
          { ok: false, error: 'Invalid Admin Passkey. Launch reset denied.' },
          401
        );
      }

      await env.DB.prepare('DELETE FROM enquiries').run();
      await env.DB.prepare('DELETE FROM reviews').run();
      await env.DB.prepare('DELETE FROM feedbacks').run();
      await env.DB.prepare('DELETE FROM contact_messages').run();
      await env.DB.prepare('DELETE FROM hostels').run();
      if (includeOwners) {
        await env.DB.prepare("DELETE FROM users WHERE role != 'admin'").run();
      } else {
        await env.DB.prepare("DELETE FROM users WHERE role = 'student'").run();
      }
      await env.DB.prepare('DELETE FROM audit_logs').run();
      await env.DB.prepare('INSERT INTO audit_logs (id, action, admin, timestamp) VALUES (?, ?, ?, ?)')
        .bind(
          `log-${Date.now()}`,
          `Jan 1 Launch Reset executed — purged all hostels, student IDs, enquiries, reviews, messages${includeOwners ? ' & test owners' : ''}.`,
          'WheresMyHostel Admin',
          new Date().toISOString()
        )
        .run();

      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Unsupported auth action.' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}
