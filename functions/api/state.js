import { jsonResponse, mapHostelRow, mapUserRow, verifyAdminRequest } from './_utils';

export async function onRequestGet({ request, env }) {
  if (!env?.DB) {
    return jsonResponse({ ok: false, error: 'Cloudflare D1 database binding missing.' }, 503);
  }

  try {
    const url = new URL(request.url);
    const scope = url.searchParams.get('scope') || 'public';
    const userId = url.searchParams.get('userId') || '';

    const hostelsRes = await env.DB.prepare('SELECT * FROM hostels ORDER BY created_at DESC').all();
    const reviewsRes = await env.DB.prepare('SELECT * FROM reviews ORDER BY date DESC').all();

    const rawHostels = (hostelsRes.results || []).map(mapHostelRow);
    const reviews = (reviewsRes.results || []).map((r) => ({
      id: r.id,
      hostelId: r.hostel_id,
      studentName: r.student_name,
      college: r.college || '',
      rating: Number(r.rating),
      comment: r.comment,
      date: r.date,
    }));

    if (scope === 'admin') {
      const isAdmin = await verifyAdminRequest(request, env);
      if (!isAdmin) {
        return jsonResponse({ ok: false, error: 'Admin sign-in required.' }, 401);
      }
      const [usersRes, enqRes, fbRes, msgRes, logRes] = await Promise.all([
        env.DB.prepare('SELECT * FROM users ORDER BY created_at DESC').all(),
        env.DB.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all(),
        env.DB.prepare('SELECT * FROM feedbacks ORDER BY created_at DESC').all(),
        env.DB.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all(),
        env.DB.prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC').all(),
      ]);

      return jsonResponse({
        ok: true,
        hostels: rawHostels,
        reviews,
        users: (usersRes.results || []).map(mapUserRow),
        enquiries: (enqRes.results || []).map((e) => ({
          id: e.id,
          hostelId: e.hostel_id,
          hostelName: e.hostel_name,
          ownerId: e.owner_id,
          studentId: e.student_id,
          studentName: e.student_name,
          studentPhone: e.student_phone,
          sharingPreference: e.sharing_preference,
          visitType: e.visit_type,
          moveInDate: e.move_in_date,
          message: e.message,
          status: e.status,
          ownerReply: e.owner_reply,
          createdAt: e.created_at,
        })),
        feedbacks: (fbRes.results || []).map((f) => ({
          id: f.id,
          userType: f.user_type,
          rating: Number(f.rating),
          category: f.category,
          message: f.message,
          email: f.email,
          status: f.status,
          createdAt: f.created_at,
        })),
        contactMessages: (msgRes.results || []).map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          locationInfo: m.location_info,
          message: m.message,
          status: m.status,
          createdAt: m.created_at,
        })),
        auditLogs: logRes.results || [],
      });
    }

    let userEnquiries = [];
    let currentUser = null;
    if (userId) {
      const uRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
      currentUser = mapUserRow(uRow);
      const enqRes = await env.DB.prepare(
        'SELECT * FROM enquiries WHERE student_id = ? OR owner_id = ? ORDER BY created_at DESC'
      )
        .bind(userId, userId)
        .all();
      userEnquiries = (enqRes.results || []).map((e) => {
        const isStudentSelf = e.student_id === userId;
        return {
          id: e.id,
          hostelId: e.hostel_id,
          hostelName: e.hostel_name,
          ownerId: e.owner_id,
          studentId: e.student_id,
          studentName: e.student_name,
          // Keep student phone private from owners — Admin Team coordinates directly
          studentPhone: isStudentSelf ? e.student_phone : 'Via WheresMyHostel Team',
          sharingPreference: e.sharing_preference,
          visitType: e.visit_type,
          moveInDate: e.move_in_date,
          message: e.message,
          status: e.status,
          ownerReply: e.owner_reply,
          createdAt: e.created_at,
        };
      });
    }

    // Never expose direct hostel owner phone/WhatsApp/email to public or student requests
    const hostels = rawHostels.map((h) => {
      const isOwnProperty = Boolean(userId && h.ownerId === userId);
      if (isOwnProperty) return h;
      return {
        ...h,
        ownerName: 'WheresMyHostel Assisted Partner',
        phone: '',
        whatsapp: '',
        email: '',
      };
    });

    return jsonResponse({
      ok: true,
      hostels,
      reviews,
      enquiries: userEnquiries,
      currentUser,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}
