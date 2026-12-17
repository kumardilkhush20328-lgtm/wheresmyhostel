import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  ReceiptText,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  cloudAuth,
  cloudHostelAction,
  cloudInteractionAction,
  cloudKycAction,
} from '../services/cloudflareSync';
import { VerificationBadge } from '../components/common/Badge';
import PaymentBillGenerator from '../components/owners/PaymentBillGenerator';
import { CONTACT_INFO, DPDP_INFO } from '../data/mockData';
import { readAndCompressImageFile, readPdfFile } from '../utils/fileHelpers';
import { formatINR } from '../utils/formatters';
import {
  buildApplicantWhatsAppUrl,
  buildStudentAssistWhatsAppUrl,
  isSubscriptionQueryRecord,
  parseSubscriptionRecord,
  serializeSubscriptionPayload,
} from '../utils/subscriptionHelpers';

async function hashLocalKey(value) {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(String(value || ''));
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return String(value || '');
}

export default function AdminDashboardView({
  currentUser,
  users,
  setUsers,
  hostels,
  setHostels,
  enquiries,
  feedbacks,
  setFeedbacks,
  contactMessages = [],
  setContactMessages,
  auditLogs,
  setAuditLogs,
  showToast,
  onOpenAuth,
  isCloudSync,
  onClearAllLocalData,
  onLaunchReset,
  onAdminLogin,
  onLogout,
  onDeleteUsers,
  onDeleteHostels,
  onSeedDemo,
  onClearDemo,
  onRefreshState,
  onUpdateStudentQuery,
}) {
  const [adminTab, setAdminTab] = useState('verification');
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [paymentDrafts, setPaymentDrafts] = useState({});
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [launchModalOpen, setLaunchModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetPasskey, setResetPasskey] = useState('');
  const [showResetPasskey, setShowResetPasskey] = useState(false);
  const [includeOwnersInReset, setIncludeOwnersInReset] = useState(true);
  const [resettingLaunch, setResettingLaunch] = useState(false);

  const demoHostelsCount = hostels.filter((h) => String(h.id || '').startsWith('demo-')).length;
  const demoUsersCount = users.filter((u) => String(u.id || '').startsWith('demo-')).length;
  const hasDemoData = demoHostelsCount > 0 || demoUsersCount > 0;

  // Admin Login Form state
  const [gateEmail, setGateEmail] = useState('');
  const [gatePasskey, setGatePasskey] = useState('');
  const [showGatePasskey, setShowGatePasskey] = useState(false);
  const [gateSubmitting, setGateSubmitting] = useState(false);

  // Filters & Multi-Select Delete states
  const [packageFilter, setPackageFilter] = useState('All');
  const [studentAreaFilter, setStudentAreaFilter] = useState('All');
  const [studentStatusFilter, setStudentStatusFilter] = useState('All');
  const [studentQuerySearch, setStudentQuerySearch] = useState('');
  const [queryDrafts, setQueryDrafts] = useState({});
  const [savingQueryId, setSavingQueryId] = useState('');
  const [refreshingQueries, setRefreshingQueries] = useState(false);
  const [hostelSearch, setHostelSearch] = useState('');
  const [hostelPackageFilter, setHostelPackageFilter] = useState('All');
  const [selectedHostelIds, setSelectedHostelIds] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [deletingIds, setDeletingIds] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoTestPassword, setDemoTestPassword] = useState('');
  const [showDemoPassword, setShowDemoPassword] = useState(false);
  const [billPrefill, setBillPrefill] = useState({
    key: 'default',
    plan: 'Partner PGs / Hostels',
    details: {},
  });

  const handleGateLogin = async (e) => {
    e.preventDefault();
    const normalizedEmail = gateEmail.trim().toLowerCase();
    if (!normalizedEmail || !gatePasskey) {
      showToast('Enter Admin email address and passkey.', 'error');
      return;
    }

    setGateSubmitting(true);
    try {
      if (isCloudSync) {
        const res = await cloudAuth({
          action: 'login',
          email: normalizedEmail,
          password: gatePasskey,
          role: 'admin',
        });
        setGatePasskey('');
        setShowGatePasskey(false);
        if (onAdminLogin && res?.user) {
          onAdminLogin(res.user);
        }
        return;
      }

      const localPasskey = String(import.meta.env.VITE_LOCAL_ADMIN_PASSKEY || '').trim();
      if (!localPasskey) {
        showToast(
          'Admin sign-in requires Cloudflare server verification (or VITE_LOCAL_ADMIN_PASSKEY in .env.local for offline dev).',
          'error'
        );
        return;
      }
      const [incomingHash, expectedHash] = await Promise.all([
        hashLocalKey(gatePasskey),
        hashLocalKey(localPasskey),
      ]);
      if (normalizedEmail !== CONTACT_INFO.email.toLowerCase() || incomingHash !== expectedHash) {
        showToast('Invalid admin email or passkey.', 'error');
        return;
      }
      const adminAccount = {
        id: 'admin-primary',
        name: 'WheresMyHostel Admin',
        email: CONTACT_INFO.email,
        phone: CONTACT_INFO.phoneDisplay,
        role: 'admin',
        phoneVerified: true,
        verificationStatus: 'Verified',
      };
      setGatePasskey('');
      setShowGatePasskey(false);
      if (onAdminLogin) onAdminLogin(adminAccount);
    } catch (err) {
      showToast(err.message || 'Admin login failed.', 'error');
    } finally {
      setGateSubmitting(false);
    }
  };

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-elevated space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold text-slate-900">
                Admin Portal Authentication
              </h1>
              <p className="text-xs text-slate-500">
                Sign in with your verified Admin email &amp; passkey to access controls.
              </p>
            </div>
          </div>

          <form onSubmit={handleGateLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-gate-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Admin Email ID *
              </label>
              <input
                id="admin-gate-email"
                required
                type="email"
                autoComplete="email"
                value={gateEmail}
                onChange={(e) => setGateEmail(e.target.value)}
                placeholder="Enter admin email"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-gate-passkey"
                className="block text-xs font-semibold text-slate-700"
              >
                Admin Passkey / Password *
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-gate-passkey"
                  required
                  type={showGatePasskey ? 'text' : 'password'}
                  autoComplete="off"
                  value={gatePasskey}
                  onChange={(e) => setGatePasskey(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowGatePasskey((prev) => !prev)}
                  aria-label={showGatePasskey ? 'Hide password' : 'Show password'}
                  aria-pressed={showGatePasskey}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showGatePasskey ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={gateSubmitting}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-60 text-white font-extrabold text-sm transition shadow-sm"
            >
              {gateSubmitting ? 'Verifying...' : 'Sign In to Admin Portal'}
            </button>
          </form>

          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Or open Admin Login Modal
            </button>
          )}
        </div>
      </div>
    );
  }

  const students = users.filter((u) => u.role === 'student');
  const owners = users.filter((u) => u.role === 'owner');
  const nonAdminUsers = users.filter((u) => u.role !== 'admin');
  const verifiedHostels = hostels.filter((h) => h.verificationStatus === 'Verified');
  const pendingHostels = hostels.filter((h) => h.verificationStatus === 'Pending');
  const rejectedHostels = hostels.filter((h) => h.verificationStatus === 'Rejected');
  const subscriptionQueries = contactMessages.filter((msg) => isSubscriptionQueryRecord(msg));
  const helpdeskMessages = contactMessages.filter((msg) => !isSubscriptionQueryRecord(msg));

  const parsedSubscriptions = subscriptionQueries.map((msg) => ({
    msg,
    sub: parseSubscriptionRecord(msg),
  }));
  const packageCounts = {
    'Partner PGs / Hostels': parsedSubscriptions.filter(
      ({ sub }) => sub.plan === 'Partner PGs / Hostels'
    ).length,
    Standard: parsedSubscriptions.filter(({ sub }) => sub.plan === 'Standard').length,
    'Free Listing': parsedSubscriptions.filter(({ sub }) => sub.plan === 'Free Listing').length,
  };
  const filteredSubscriptions =
    packageFilter === 'All'
      ? parsedSubscriptions
      : parsedSubscriptions.filter(({ sub }) => sub.plan === packageFilter);

  const enrichedEnquiries = enquiries.map((enq) => {
    const hostel = hostels.find((h) => h.id === enq.hostelId) || null;
    const student = users.find((u) => u.id === enq.studentId) || null;
    const areaCity = hostel?.city || 'Area Not Specified';
    return { enq, hostel, student, areaCity };
  });
  const studentQueryAreas = Array.from(
    new Set(enrichedEnquiries.map((item) => item.areaCity).filter(Boolean))
  ).sort();
  const pendingQueriesCount = enrichedEnquiries.filter(
    ({ enq }) => (enq.status || 'Pending') === 'Pending'
  ).length;
  const inProgressQueriesCount = enrichedEnquiries.filter(({ enq }) =>
    ['Team Contacted', 'Visit Scheduled', 'Alternative Offered'].includes(enq.status)
  ).length;
  const resolvedQueriesCount = enrichedEnquiries.filter(({ enq }) =>
    ['Approved', 'Confirmed', 'Seat Confirmed', 'Declined', 'Closed / Unavailable'].includes(
      enq.status
    )
  ).length;
  const filteredStudentQueries = enrichedEnquiries.filter(({ enq, hostel, student, areaCity }) => {
    const statusVal = enq.status || 'Pending';
    if (studentStatusFilter === 'Pending' && statusVal !== 'Pending') return false;
    if (
      studentStatusFilter === 'In Progress' &&
      !['Team Contacted', 'Visit Scheduled', 'Alternative Offered'].includes(statusVal)
    ) {
      return false;
    }
    if (
      studentStatusFilter === 'Resolved' &&
      !['Approved', 'Confirmed', 'Seat Confirmed', 'Declined', 'Closed / Unavailable'].includes(
        statusVal
      )
    ) {
      return false;
    }
    if (studentAreaFilter !== 'All' && areaCity !== studentAreaFilter) return false;
    const q = studentQuerySearch.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      enq.studentId,
      enq.studentName,
      enq.studentPhone,
      student?.email,
      student?.college,
      enq.hostelName,
      hostel?.city,
      hostel?.district,
      hostel?.state,
      hostel?.pincode,
      enq.sharingPreference,
      enq.message,
      enq.ownerReply,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const filteredHostelsForAdmin = hostels.filter((h) => {
    if (hostelPackageFilter !== 'All') {
      const planRaw = String(h.listingPlan || 'Free Listing').toLowerCase();
      if (
        hostelPackageFilter === 'Partner PGs / Hostels' &&
        !(planRaw.includes('partner') || planRaw.includes('pioneer') || planRaw.includes('founding'))
      ) {
        return false;
      }
      if (hostelPackageFilter === 'Standard' && !planRaw.includes('standard')) return false;
      if (
        hostelPackageFilter === 'Free Listing' &&
        (planRaw.includes('partner') ||
          planRaw.includes('pioneer') ||
          planRaw.includes('founding') ||
          planRaw.includes('standard') ||
          planRaw.includes('paid'))
      ) {
        return false;
      }
    }
    const q = hostelSearch.trim().toLowerCase();
    if (!q) return true;
    return [h.id, h.name, h.ownerName, h.city, h.district, h.pincode, h.state]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const filteredUsersForAdmin = nonAdminUsers.filter((u) => {
    if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return [u.id, u.name, u.email, u.phone, u.college, u.role]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const logAudit = (action) => {
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action,
        admin: currentUser.name,
        timestamp: new Date().toLocaleString(),
      },
      ...prev,
    ]);
  };

  const handleApproveOwner = async (ownerId, temporaryApproved = false) => {
    const status = temporaryApproved ? 'Temporary Verified' : 'Verified';
    const feedback = temporaryApproved
      ? 'Residence Certificate (Temporary) verified by Admin.'
      : 'Residence Certificate & Government ID PDF approved by Admin.';

    if (isCloudSync) {
      try {
        await cloudKycAction({
          action: 'approve',
          ownerId,
          adminName: currentUser.name,
          temporaryApproved,
        });
      } catch (err) {
        showToast(err.message || 'Failed to approve owner in cloud DB.', 'error');
        return;
      }
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === ownerId ? { ...u, verificationStatus: status, adminFeedback: feedback } : u
      )
    );
    setHostels((prev) =>
      prev.map((h) =>
        h.ownerId === ownerId
          ? { ...h, verificationStatus: 'Verified', adminRejectionReason: '' }
          : h
      )
    );
    logAudit(`Approved Owner (${ownerId}) [${status}] and published listings.`);
    showToast(
      temporaryApproved
        ? 'Temporary Residence Verification approved — owner listings are live!'
        : 'Full KYC Verified & listings published live with Verified Owner badge!'
    );
  };

  const handleRejectOwner = async (ownerId) => {
    const reason =
      rejectionReasons[ownerId] ||
      'Please upload a clear Residence Certificate (Photo + PDF) and valid Gov ID PDF.';

    if (isCloudSync) {
      try {
        await cloudKycAction({
          action: 'reject',
          ownerId,
          adminName: currentUser.name,
          reason,
        });
      } catch (err) {
        showToast(err.message || 'Failed to reject owner in cloud DB.', 'error');
        return;
      }
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === ownerId ? { ...u, verificationStatus: 'Rejected', adminFeedback: reason } : u
      )
    );
    setHostels((prev) =>
      prev.map((h) =>
        h.ownerId === ownerId
          ? { ...h, verificationStatus: 'Rejected', adminRejectionReason: reason }
          : h
      )
    );
    logAudit(`Rejected Owner (${ownerId}) verification. Reason: ${reason}`);
    showToast('Owner verification rejected with feedback sent to owner.');
  };

  const handlePurgeOwnerDocs = async (ownerId) => {
    if (isCloudSync) {
      try {
        await cloudKycAction({
          action: 'purge',
          ownerId,
          adminName: currentUser.name,
        });
      } catch (err) {
        showToast(err.message || 'Failed to purge KYC files.', 'error');
        return;
      }
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === ownerId
          ? {
              ...u,
              documents: {
                ...u.documents,
                ownerPhotoDataUrl: '',
                ownerPhotoName: '[PURGED PER RETENTION POLICY]',
                residencePdfDataUrl: '',
                residencePdfName: '[PURGED PER RETENTION POLICY]',
                idPdfDataUrl: '',
                idPdfName: '[PURGED PER RETENTION POLICY]',
                managerAuthDataUrl: '',
              },
            }
          : u
      )
    );
    logAudit(`Purged raw KYC files for Owner (${ownerId}) per retention policy.`);
    showToast('Sensitive document files purged per privacy retention policy.');
  };

  const handleModerateHostel = async (hostel, action) => {
    if (action === 'approve') {
      if (isCloudSync) {
        try {
          await cloudHostelAction({
            action: 'moderate',
            hostelId: hostel.id,
            verificationStatus: 'Verified',
            adminName: currentUser.name,
          });
        } catch (err) {
          showToast(err.message || 'Failed to approve hostel.', 'error');
          return;
        }
      }
      setHostels((prev) =>
        prev.map((item) =>
          item.id === hostel.id ? { ...item, verificationStatus: 'Verified' } : item
        )
      );
      logAudit(`Approved hostel listing: ${hostel.name}`);
      showToast('Hostel listing approved!');
      return;
    }

    if (isCloudSync) {
      try {
        await cloudHostelAction({ action: 'delete', hostelId: hostel.id });
      } catch (err) {
        showToast(err.message || 'Failed to delete listing.', 'error');
        return;
      }
    }
    setHostels((prev) => prev.filter((item) => item.id !== hostel.id));
    logAudit(`Removed suspended listing: ${hostel.name}`);
    showToast('Listing removed.');
  };

  const handleResolveFeedback = async (feedbackId) => {
    if (isCloudSync) {
      try {
        await cloudInteractionAction({ type: 'feedback-resolve', feedbackId });
      } catch (err) {
        showToast(err.message || 'Failed to resolve feedback.', 'error');
        return;
      }
    }
    setFeedbacks((prev) =>
      prev.map((item) => (item.id === feedbackId ? { ...item, status: 'Resolved' } : item))
    );
    showToast('Marked as resolved.');
  };

  const handleResolveContact = async (contactId, nextStatus = 'Resolved') => {
    if (isCloudSync) {
      try {
        await cloudInteractionAction({
          type: 'contact-resolve',
          contactId,
          status: nextStatus,
        });
      } catch (err) {
        showToast(err.message || 'Failed to update status.', 'error');
        return;
      }
    }
    if (setContactMessages) {
      setContactMessages((prev) =>
        prev.map((item) => (item.id === contactId ? { ...item, status: nextStatus } : item))
      );
    }
    logAudit(`Updated application/message (${contactId}) status to ${nextStatus}.`);
    showToast(`Marked as ${nextStatus}.`);
  };

  const getPaymentDraft = (sub) => ({
    utrNumber: paymentDrafts[sub.id]?.utrNumber ?? sub.utrNumber ?? '',
    paidAmount: paymentDrafts[sub.id]?.paidAmount ?? String(sub.paidAmount ?? sub.totalInr ?? ''),
    paymentDate:
      paymentDrafts[sub.id]?.paymentDate ??
      sub.paymentDate ??
      new Date().toISOString().split('T')[0],
    paymentNote: paymentDrafts[sub.id]?.paymentNote ?? sub.paymentNote ?? '',
    paymentProofName: paymentDrafts[sub.id]?.paymentProofName ?? sub.paymentProofName ?? '',
    paymentProofDataUrl:
      paymentDrafts[sub.id]?.paymentProofDataUrl ?? sub.paymentProofDataUrl ?? '',
    paymentProofType: paymentDrafts[sub.id]?.paymentProofType ?? sub.paymentProofType ?? '',
  });

  const updatePaymentDraft = (msgId, patch, sub) => {
    setPaymentDrafts((prev) => {
      const current = prev[msgId] || {
        utrNumber: sub.utrNumber || '',
        paidAmount: String(sub.paidAmount ?? sub.totalInr ?? ''),
        paymentDate: sub.paymentDate || new Date().toISOString().split('T')[0],
        paymentNote: sub.paymentNote || '',
        paymentProofName: sub.paymentProofName || '',
        paymentProofDataUrl: sub.paymentProofDataUrl || '',
        paymentProofType: sub.paymentProofType || '',
      };
      return { ...prev, [msgId]: { ...current, ...patch } };
    });
  };

  const handleProofFileSelect = async (msgId, file, sub) => {
    if (!file) return;
    try {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const result = isPdf
        ? await readPdfFile(file, 450)
        : await readAndCompressImageFile(file, 800);
      updatePaymentDraft(
        msgId,
        {
          paymentProofName: result.name,
          paymentProofDataUrl: result.dataUrl,
          paymentProofType: isPdf ? 'pdf' : 'image',
        },
        sub
      );
      showToast(`Payment proof attached: ${result.name}`);
    } catch (err) {
      showToast(err.message || 'Could not process payment proof file.', 'error');
    }
  };

  const findLinkedHostel = (sub) =>
    hostels.find(
      (h) =>
        (sub.hostelId && h.id === sub.hostelId) ||
        (sub.email &&
          String(h.email || '').toLowerCase() === String(sub.email || '').toLowerCase() &&
          (!sub.hostelName ||
            String(h.name || '').toLowerCase() === String(sub.hostelName || '').toLowerCase()))
    ) ||
    hostels.find(
      (h) =>
        sub.email && String(h.email || '').toLowerCase() === String(sub.email || '').toLowerCase()
    );

  const handleUpdateSubscription = async (msg, sub, targetStatus) => {
    const draft = getPaymentDraft(sub);
    const hasProof = Boolean(draft.paymentProofDataUrl);
    const hasUtr = Boolean(String(draft.utrNumber || '').trim());

    if (targetStatus === 'Final Approved' && sub.totalInr > 0 && !hasProof && !hasUtr) {
      showToast(
        'Please upload Payment Proof (screenshot/PDF) or enter UTR/Transaction Ref before Final Approval.',
        'error'
      );
      return;
    }

    if (targetStatus === 'Payment Proof Uploaded' && !hasProof && !hasUtr) {
      showToast('Please attach a payment proof image/PDF or UTR reference first.', 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const linkedHostel = findLinkedHostel(sub);
    const nextMeta = {
      applicationId: sub.applicationId,
      ownerName: sub.ownerName,
      hostelName: sub.hostelName,
      city: sub.city,
      nearestCollege: sub.nearestCollege,
      totalSeats: sub.totalSeats,
      vacantSeats: sub.vacantSeats,
      phone: sub.phone,
      email: sub.email,
      plan: sub.plan,
      amountInr: sub.amountInr,
      gstInr: sub.gstInr,
      totalInr: sub.totalInr,
      paymentMode: sub.paymentMode,
      includes: sub.includes,
      utrNumber: String(draft.utrNumber || '').trim(),
      paidAmount: draft.paidAmount,
      paymentDate: draft.paymentDate,
      paymentNote: String(draft.paymentNote || '').trim(),
      paymentProofName: draft.paymentProofName,
      paymentProofDataUrl: draft.paymentProofDataUrl,
      paymentProofType: draft.paymentProofType,
      paymentStatus: targetStatus,
      finalApprovedAt: targetStatus === 'Final Approved' ? nowIso : sub.finalApprovedAt || '',
      finalApprovedBy:
        targetStatus === 'Final Approved' ? currentUser.name : sub.finalApprovedBy || '',
      hostelId: sub.hostelId || linkedHostel?.id || '',
    };

    const nextMessage = serializeSubscriptionPayload(nextMeta);
    const auditAction =
      targetStatus === 'Final Approved'
        ? `Final Approved subscription ${sub.applicationId} (${sub.plan} - ₹${sub.totalInr}) for ${sub.hostelName || sub.ownerName}${draft.utrNumber ? ` [UTR: ${draft.utrNumber}]` : ''}.`
        : `Updated subscription ${sub.applicationId} (${sub.ownerName}) status to ${targetStatus}.`;

    if (isCloudSync) {
      try {
        await cloudInteractionAction({
          type: 'subscription-update',
          contactId: msg.id,
          status: targetStatus,
          message: nextMessage,
          auditAction,
          adminName: currentUser.name,
        });
      } catch (err) {
        showToast(err.message || 'Failed to update subscription in cloud DB.', 'error');
        return;
      }
    }

    if (setContactMessages) {
      setContactMessages((prev) =>
        prev.map((item) =>
          item.id === msg.id ? { ...item, status: targetStatus, message: nextMessage } : item
        )
      );
    }

    if (targetStatus === 'Final Approved' && linkedHostel) {
      const targetPlan = sub.bill.portalPlanId;
      const refText = draft.utrNumber || draft.paymentProofName || 'Payment Verified';
      if (isCloudSync) {
        try {
          await cloudHostelAction({
            action: 'update-plan',
            hostelId: linkedHostel.id,
            listingPlan: targetPlan,
            subscriptionStatus: 'Final Approved',
            paymentProofRef: refText,
            finalApprovedAt: nowIso,
            adminName: currentUser.name,
          });
        } catch (err) {
          showToast(
            err.message || 'Subscription approved, but failed to sync plan to linked hostel.',
            'error'
          );
        }
      }
      setHostels((prev) =>
        prev.map((h) =>
          h.id === linkedHostel.id
            ? {
                ...h,
                listingPlan: targetPlan,
                subscriptionStatus: 'Final Approved',
                paymentProofRef: refText,
                finalApprovedAt: nowIso,
              }
            : h
        )
      );
    }

    logAudit(auditAction);
    showToast(
      targetStatus === 'Final Approved'
        ? `Final Approval granted for ${sub.applicationId}!`
        : `Subscription query updated: ${targetStatus}`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-700">
            Platform Governance &amp; DPDP Compliance
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Admin Dashboard &amp; Owner Document Verification
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 max-w-md">
            <strong>DPDP Rules Safeguards:</strong> {DPDP_INFO.auditLogRetention} • Breach notice{' '}
            {DPDP_INFO.breachNoticeWindow}.
          </div>
          {onSeedDemo && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <input
                  type={showDemoPassword ? 'text' : 'password'}
                  aria-label="Set demo test login password"
                  value={demoTestPassword}
                  onChange={(e) => setDemoTestPassword(e.target.value)}
                  placeholder="Set demo password (optional)"
                  className="w-48 pl-3 pr-8 py-2.5 rounded-2xl bg-white border border-slate-300 focus:border-emerald-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowDemoPassword((prev) => !prev)}
                  aria-label={showDemoPassword ? 'Hide demo password' : 'Show demo password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                >
                  {showDemoPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                disabled={demoLoading}
                onClick={async () => {
                  const trimmed = demoTestPassword.trim();
                  if (trimmed && trimmed.length < 6) {
                    showToast('Demo login password must be at least 6 characters.', 'error');
                    return;
                  }
                  setDemoLoading(true);
                  try {
                    await onSeedDemo(trimmed);
                  } catch (err) {
                    showToast(err.message || 'Failed to load demo PGs.', 'error');
                  } finally {
                    setDemoLoading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition"
              >
                <span>{demoLoading ? 'Processing...' : 'Load 8 Demo PGs & IDs'}</span>
              </button>
            </div>
          )}
          {onClearDemo && hasDemoData && (
            <button
              type="button"
              disabled={demoLoading}
              onClick={async () => {
                setDemoLoading(true);
                try {
                  await onClearDemo();
                } catch (err) {
                  showToast(err.message || 'Failed to clear demo data.', 'error');
                } finally {
                  setDemoLoading(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold shadow-sm transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Demo IDs Only ({demoHostelsCount} PGs / {demoUsersCount} IDs)</span>
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock / Logout Admin</span>
            </button>
          )}
          {onLaunchReset && (
            <button
              type="button"
              onClick={() => {
                setResetConfirmText('');
                setResetPasskey('');
                setShowResetPasskey(false);
                setLaunchModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Jan 1 Launch Reset (Delete Hostels, Students &amp; Cache)</span>
            </button>
          )}
          {!isCloudSync && onClearAllLocalData && (
            <div>
              {!confirmResetAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Local Browser Only</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-rose-300 shadow-sm">
                  <span className="text-[11px] font-bold text-rose-800 px-1">Delete all data?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllLocalData();
                      setConfirmResetAll(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    Yes, Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {hasDemoData && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <strong>Demo Test IDs Active ({demoHostelsCount} PGs / {demoUsersCount} Users):</strong>{' '}
            Student <code>demo.student1@wheresmyhostel.com</code> • PG Owner{' '}
            <code>demo.owner1@wheresmyhostel.com</code>
          </div>
          <div className="text-[11px] text-emerald-800">
            Enter a 6+ char password in <em>Set demo password</em> and click{' '}
            <strong>Load 8 Demo PGs &amp; IDs</strong> to sign in with it.
          </div>
        </div>
      )}

      {launchModalOpen && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-6 shadow-elevated space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
                Pre-Launch Clean Wipe (Jan 1 Fresh Start)
              </div>
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Delete All Hostels, Student IDs, Details &amp; Browser Cache
              </h2>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                This permanently deletes all test Hostel listings, all Student accounts/IDs,
                enquiries, reviews, feedbacks, contact/subscription test messages, and clears all
                browser caches (<code>localStorage</code>, <code>sessionStorage</code>,{' '}
                <code>CacheStorage</code>) so you start completely fresh for launch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLaunchModalOpen(false)}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={includeOwnersInReset}
              onChange={(e) => setIncludeOwnersInReset(e.target.checked)}
              className="rounded border-rose-300 text-rose-600"
            />
            <span>
              Also delete test Hostel Owner accounts (keeps your Admin account signed in)
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-w-2xl">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Type <code>RESET</code> to confirm *
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-rose-300 text-slate-900 font-bold focus:outline-none"
              />
            </div>

            {isCloudSync && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Verify Admin Passkey *
                </label>
                <div className="relative">
                  <input
                    type={showResetPasskey ? 'text' : 'password'}
                    value={resetPasskey}
                    onChange={(e) => setResetPasskey(e.target.value)}
                    placeholder="Enter Admin Passkey"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white border border-rose-300 text-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPasskey((prev) => !prev)}
                    aria-label={showResetPasskey ? 'Hide passkey' : 'Show passkey'}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                  >
                    {showResetPasskey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={resettingLaunch}
              onClick={async () => {
                if (resetConfirmText.trim().toUpperCase() !== 'RESET') {
                  showToast('Please type RESET in capital letters to confirm.', 'error');
                  return;
                }
                if (isCloudSync && !resetPasskey.trim()) {
                  showToast('Please enter your Admin Passkey to wipe cloud database.', 'error');
                  return;
                }
                setResettingLaunch(true);
                try {
                  await onLaunchReset({
                    adminPasskey: resetPasskey,
                    includeOwners: includeOwnersInReset,
                  });
                  setLaunchModalOpen(false);
                } catch (err) {
                  showToast(err.message || 'Launch reset failed.', 'error');
                } finally {
                  setResettingLaunch(false);
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {resettingLaunch
                  ? 'Deleting All Data & Cache...'
                  : 'Wipe All Hostels, Student IDs & Caches Now'}
              </span>
            </button>
          </div>
        </div>
      )}

      {hasDemoData && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div>
            <strong>Demo Test Mode Active:</strong> {demoHostelsCount} Demo PG listing(s) and{' '}
            {demoUsersCount} Demo User ID(s) (`demo-*`) are loaded for student search testing.
            Delete them via <strong>Delete Demo IDs Only</strong> or{' '}
            <strong>Jan 1 Launch Reset</strong> before going live.
          </div>
          {onClearDemo && (
            <button
              type="button"
              disabled={demoLoading}
              onClick={async () => {
                setDemoLoading(true);
                try {
                  await onClearDemo();
                } catch (err) {
                  showToast(err.message || 'Failed to clear demo data.', 'error');
                } finally {
                  setDemoLoading(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 transition"
            >
              Delete All Demo Data Now
            </button>
          )}
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Total Students', val: students.length, color: 'text-slate-900' },
          { label: 'Total Owners', val: owners.length, color: 'text-slate-900' },
          { label: 'Total Hostels', val: hostels.length, color: 'text-slate-900' },
          { label: 'Verified Live', val: verifiedHostels.length, color: 'text-emerald-600' },
          { label: 'Pending Review', val: pendingHostels.length, color: 'text-amber-600' },
          { label: 'Rejected', val: rejectedHostels.length, color: 'text-rose-600' },
          { label: 'Total Enquiries', val: enquiries.length, color: 'text-teal-700' },
        ].map((k) => (
          <div
            key={k.label}
            className="bg-white border border-slate-200 rounded-2xl p-4 text-center shadow-soft"
          >
            <div className={`text-2xl font-extrabold tabular-nums ${k.color}`}>{k.val}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
        {[
          { id: 'verification', label: `Document Verification (${owners.length})` },
          {
            id: 'subscriptions',
            label: `Owner Queries by Package (${subscriptionQueries.length})`,
          },
          { id: 'bill-generator', label: 'Payment Bill Generator' },
          {
            id: 'student-queries',
            label: `Student Queries & Outcomes (${enquiries.length})${pendingQueriesCount > 0 ? ` • ${pendingQueriesCount} New` : ''}`,
          },
          { id: 'hostels', label: `Hostels / PGs (${hostels.length})` },
          { id: 'users', label: `Student & Owner IDs (${nonAdminUsers.length})` },
          { id: 'feedback', label: `Feedback & Reports (${feedbacks.length})` },
          { id: 'contacts', label: `Contact & DPDP Helpdesk (${helpdeskMessages.length})` },
          { id: 'audit', label: `Audit Log (${auditLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setAdminTab(t.id);
              if (t.id === 'student-queries' && isCloudSync && onRefreshState) {
                onRefreshState(true).catch(() => {});
              }
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              adminTab === t.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {adminTab === 'verification' && (
        <div className="space-y-5">
          {owners.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No hostel owners registered yet.
            </p>
          ) : (
            owners.map((owner) => (
              <div
                key={owner.id}
                className="bg-white border border-slate-200 rounded-3xl p-6 shadow-soft space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-base">{owner.name}</h3>
                      <VerificationBadge status={owner.verificationStatus} />
                      {owner.isManager && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold">
                          Hostel Manager
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {owner.email} • {owner.phone} • Submitted:{' '}
                      {owner.documents?.submittedAt || 'Not yet'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePurgeOwnerDocs(owner.id)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 underline self-start"
                  >
                    Retention Policy: Purge Raw Files
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
                  <div className="space-y-2">
                    <div className="text-slate-400 font-semibold">
                      1. Residence Certificate (Photo + PDF)
                    </div>
                    {owner.documents?.ownerPhotoDataUrl && (
                      <img
                        src={owner.documents.ownerPhotoDataUrl}
                        alt={`${owner.name} KYC`}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                      />
                    )}
                    <div className="text-slate-700 font-medium">
                      Photo: {owner.documents?.ownerPhotoName || 'Missing'}
                    </div>
                    <div className="text-emerald-700 font-semibold flex items-center gap-2 flex-wrap">
                      <span>PDF: {owner.documents?.residencePdfName || 'Missing'}</span>
                      {owner.documents?.residencePdfDataUrl && (
                        <a
                          href={owner.documents.residencePdfDataUrl}
                          download={owner.documents.residencePdfName || 'residence-certificate.pdf'}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Download className="w-3 h-3" />
                          <span>Open</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-slate-400 font-semibold">2. Government ID PDF</div>
                    <div className="text-slate-900 font-bold">
                      {owner.documents?.idProofType || 'Not Submitted'}{' '}
                      {owner.documents?.idProofNumber ? `(${owner.documents.idProofNumber})` : ''}
                    </div>
                    <div className="text-emerald-700 font-semibold flex items-center gap-2 flex-wrap">
                      <span>PDF: {owner.documents?.idPdfName || 'Pending / Not uploaded'}</span>
                      {owner.documents?.idPdfDataUrl && (
                        <a
                          href={owner.documents.idPdfDataUrl}
                          download={owner.documents.idPdfName || 'government-id.pdf'}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Download className="w-3 h-3" />
                          <span>Open</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-slate-400 font-semibold">3. Manager Auth / Consent</div>
                    <div className="text-slate-900 font-bold">
                      Consent: {owner.documents?.consentGiven ? 'Signed ✓' : 'Pending'}
                    </div>
                    <div className="text-slate-600 flex items-center gap-2 flex-wrap">
                      <span>
                        {owner.isManager
                          ? `Auth Letter: ${owner.documents?.managerAuthFileName || 'Missing'}`
                          : 'Direct Property Owner'}
                      </span>
                      {owner.isManager && owner.documents?.managerAuthDataUrl && (
                        <a
                          href={owner.documents.managerAuthDataUrl}
                          download={
                            owner.documents.managerAuthFileName || 'manager-authorization.pdf'
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Download className="w-3 h-3" />
                          <span>Open</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 pt-1">
                  <input
                    type="text"
                    value={rejectionReasons[owner.id] || ''}
                    onChange={(e) =>
                      setRejectionReasons({ ...rejectionReasons, [owner.id]: e.target.value })
                    }
                    placeholder="Optional rejection reason / request additional docs..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApproveOwner(owner.id, true)}
                      className="px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs transition"
                    >
                      Approve Temporary (Residence)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveOwner(owner.id, false)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition"
                    >
                      Approve Full Verified Badge
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectOwner(owner.id)}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {adminTab === 'hostels' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="text"
                value={hostelSearch}
                onChange={(e) => setHostelSearch(e.target.value)}
                placeholder="Search PG / Hostel ID, name, city, PIN..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
              />
              <select
                value={hostelPackageFilter}
                onChange={(e) => setHostelPackageFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none"
              >
                <option value="All">All Price Packages</option>
                <option value="Partner PGs / Hostels">Partner PGs / Hostels (₹999)</option>
                <option value="Standard">Standard (₹5,999)</option>
                <option value="Free Listing">Free Listing (₹0)</option>
              </select>
            </div>

            {filteredHostelsForAdmin.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    type="checkbox"
                    checked={
                      filteredHostelsForAdmin.length > 0 &&
                      filteredHostelsForAdmin.every((h) => selectedHostelIds.includes(h.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedHostelIds(filteredHostelsForAdmin.map((h) => h.id));
                      } else {
                        setSelectedHostelIds([]);
                      }
                    }}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>Select All ({filteredHostelsForAdmin.length})</span>
                </label>

                {selectedHostelIds.length > 0 && onDeleteHostels && (
                  <button
                    type="button"
                    disabled={deletingIds}
                    onClick={async () => {
                      setDeletingIds(true);
                      try {
                        await onDeleteHostels(selectedHostelIds);
                        setSelectedHostelIds([]);
                      } catch (err) {
                        showToast(err.message || 'Failed to delete selected PGs.', 'error');
                      } finally {
                        setDeletingIds(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected PGs ({selectedHostelIds.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredHostelsForAdmin.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No hostels match your filter.
            </p>
          ) : (
            filteredHostelsForAdmin.map((h) => {
              const isChecked = selectedHostelIds.includes(h.id);
              const isPaidPlan =
                String(h.listingPlan || '').includes('Partner') ||
                String(h.listingPlan || '').includes('Pioneer') ||
                String(h.listingPlan || '').includes('Founding') ||
                String(h.listingPlan || '').includes('Standard') ||
                String(h.listingPlan || '').includes('Paid');
              return (
                <div
                  key={h.id}
                  className={`bg-white border rounded-2xl p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isChecked ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select hostel ${h.name}`}
                      checked={isChecked}
                      onChange={(e) => {
                        setSelectedHostelIds((prev) =>
                          e.target.checked ? [...prev, h.id] : prev.filter((id) => id !== h.id)
                        );
                      }}
                      className="mt-1 rounded border-slate-300 text-rose-600"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold tabular-nums">
                          ID: {h.id}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{h.name}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            h.verificationStatus === 'Verified'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {h.verificationStatus}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isPaidPlan
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {h.listingPlan || 'Free Listing'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Owner: {h.ownerName} ({h.phone}) • {h.city}
                        {h.pincode ? ` (${h.pincode})` : ''}
                        {h.district ? `, ${h.district}` : ''}, {h.state} •{' '}
                        {formatINR(h.monthlyRent)}/mo
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {h.verificationStatus !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => handleModerateHostel(h, 'approve')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
                      >
                        Approve Listing
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onDeleteHostels ? onDeleteHostels([h.id]) : handleModerateHostel(h, 'delete')
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete PG</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {adminTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {[
                { id: 'all', label: `All (${nonAdminUsers.length})` },
                { id: 'student', label: `Students (${students.length})` },
                { id: 'owner', label: `Owners (${owners.length})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setUserRoleFilter(pill.id);
                    setSelectedUserIds([]);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    userRoleFilter === pill.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search Student/Owner ID, name, email, phone..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
              />
            </div>

            {selectedUserIds.length > 0 && onDeleteUsers && (
              <button
                type="button"
                disabled={deletingIds}
                onClick={async () => {
                  setDeletingIds(true);
                  try {
                    await onDeleteUsers(selectedUserIds);
                    setSelectedUserIds([]);
                  } catch (err) {
                    showToast(err.message || 'Failed to delete selected accounts.', 'error');
                  } finally {
                    setDeletingIds(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold transition shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected IDs ({selectedUserIds.length})</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-soft overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="p-3.5 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all filtered users"
                      checked={
                        filteredUsersForAdmin.length > 0 &&
                        filteredUsersForAdmin.every((u) => selectedUserIds.includes(u.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedUserIds(filteredUsersForAdmin.map((u) => u.id));
                        } else {
                          setSelectedUserIds([]);
                        }
                      }}
                      className="rounded border-slate-300 text-rose-600"
                    />
                  </th>
                  <th className="p-3.5 font-bold">Account ID</th>
                  <th className="p-3.5 font-bold">Name &amp; College</th>
                  <th className="p-3.5 font-bold">Role</th>
                  <th className="p-3.5 font-bold">Email &amp; Phone</th>
                  <th className="p-3.5 font-bold">Status</th>
                  <th className="p-3.5 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsersForAdmin.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      No matching student or owner accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredUsersForAdmin.map((u) => {
                    const isSelected = selectedUserIds.includes(u.id);
                    return (
                      <tr key={u.id} className={isSelected ? 'bg-rose-50/40' : ''}>
                        <td className="p-3.5">
                          <input
                            type="checkbox"
                            aria-label={`Select account ${u.id}`}
                            checked={isSelected}
                            onChange={(e) => {
                              setSelectedUserIds((prev) =>
                                e.target.checked
                                  ? [...prev, u.id]
                                  : prev.filter((id) => id !== u.id)
                              );
                            }}
                            className="rounded border-slate-300 text-rose-600"
                          />
                        </td>
                        <td className="p-3.5 font-mono text-[11px] font-bold text-slate-700">
                          {u.id}
                        </td>
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          {u.college && (
                            <div className="text-[11px] text-slate-500">{u.college}</div>
                          )}
                        </td>
                        <td className="p-3.5 uppercase text-emerald-700 font-bold">{u.role}</td>
                        <td className="p-3.5 text-slate-600">
                          {u.email} • {u.phone}
                        </td>
                        <td className="p-3.5 text-slate-700 font-medium">
                          {u.verificationStatus || 'Active'}
                        </td>
                        <td className="p-3.5 text-right">
                          {onDeleteUsers && (
                            <button
                              type="button"
                              onClick={() => onDeleteUsers([u.id])}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] transition"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete ID</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adminTab === 'student-queries' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'All', label: `All Queries (${enquiries.length})` },
                  { id: 'Pending', label: `Pending (${pendingQueriesCount})` },
                  { id: 'In Progress', label: `In Progress (${inProgressQueriesCount})` },
                  { id: 'Resolved', label: `Confirmed / Closed (${resolvedQueriesCount})` },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setStudentStatusFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      studentStatusFilter === chip.id
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {onRefreshState && isCloudSync && (
                <button
                  type="button"
                  disabled={refreshingQueries}
                  onClick={async () => {
                    setRefreshingQueries(true);
                    try {
                      await onRefreshState(false);
                    } catch (err) {
                      showToast(err.message || 'Could not refresh live queries.', 'error');
                    } finally {
                      setRefreshingQueries(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${refreshingQueries ? 'animate-spin' : ''}`} />
                  <span>{refreshingQueries ? 'Refreshing...' : 'Refresh Live Queries'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <input
                  type="text"
                  value={studentQuerySearch}
                  onChange={(e) => setStudentQuerySearch(e.target.value)}
                  placeholder="Search student ID, name, phone, area/PIN, chosen hostel, or outcome..."
                  className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                />
                <select
                  value={studentAreaFilter}
                  onChange={(e) => setStudentAreaFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none"
                >
                  <option value="All">All Areas ({enrichedEnquiries.length})</option>
                  {studentQueryAreas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-xs font-semibold text-slate-600">
                Showing <strong>{filteredStudentQueries.length}</strong> of {enquiries.length}{' '}
                student queries
              </div>
            </div>
          </div>

          {filteredStudentQueries.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No student hostel/PG queries match this area or search filter.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredStudentQueries.map(({ enq, hostel, student, areaCity }) => {
                const studentWaUrl = buildStudentAssistWhatsAppUrl({
                  studentPhone: enq.studentPhone,
                  studentName: enq.studentName,
                  hostelName: enq.hostelName,
                  city: hostel?.city || '',
                  sharingPreference: enq.sharingPreference,
                });
                const draft = queryDrafts[enq.id] || {
                  status: enq.status || 'Pending',
                  outcomeNote: enq.ownerReply || '',
                };
                const setDraftField = (field, val) =>
                  setQueryDrafts((prev) => ({
                    ...prev,
                    [enq.id]: {
                      ...(prev[enq.id] || {
                        status: enq.status || 'Pending',
                        outcomeNote: enq.ownerReply || '',
                      }),
                      [field]: val,
                    },
                  }));
                return (
                  <div
                    key={enq.id}
                    className="bg-white border border-slate-200 rounded-3xl p-5 shadow-soft space-y-3.5"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold font-mono">
                            Student ID: {enq.studentId}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>
                              {areaCity}
                              {hostel?.pincode ? ` (${hostel.pincode})` : ''}
                              {hostel?.state ? `, ${hostel.state}` : ''}
                            </span>
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                              ['Approved', 'Confirmed', 'Seat Confirmed'].includes(enq.status)
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : ['Team Contacted', 'Visit Scheduled', 'Alternative Offered'].includes(
                                    enq.status
                                  )
                                ? 'bg-sky-50 border-sky-200 text-sky-900'
                                : ['Declined', 'Closed / Unavailable'].includes(enq.status)
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            {enq.status || 'Pending'}
                          </span>
                          <span className="text-[11px] text-slate-500">{enq.createdAt}</span>
                        </div>

                        <h3 className="font-display text-base font-extrabold text-slate-900">
                          {enq.studentName} → {enq.hostelName}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Phone: <strong>{enq.studentPhone}</strong>
                          {student?.email ? ` • Email: ${student.email}` : ''}
                          {student?.college ? ` • College: ${student.college}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={`tel:${enq.studentPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call Student</span>
                        </a>
                        {studentWaUrl && (
                          <a
                            href={studentWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Assist on WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 text-xs">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900">
                          Respective Area Hostel / PG Details:
                        </div>
                        <div className="text-slate-700">
                          <strong>{hostel?.name || enq.hostelName}</strong> •{' '}
                          {hostel
                            ? `${hostel.city}${hostel.district ? `, ${hostel.district}` : ''} (Near ${hostel.nearbyCollege})`
                            : 'Hostel details linked by ID'}
                        </div>
                        {hostel && (
                          <div className="text-slate-600">
                            Package: <strong>{hostel.listingPlan || 'Free Listing'}</strong> • Rent:{' '}
                            <strong>{formatINR(hostel.monthlyRent)}/mo</strong> • Owner:{' '}
                            {hostel.ownerName} ({hostel.phone})
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-slate-900">What Student Asked For:</div>
                        <div className="text-slate-700">
                          Sharing: <strong>{enq.sharingPreference}</strong> • Visit Type:{' '}
                          <strong>{enq.visitType || 'Not specified'}</strong>
                          {enq.moveInDate ? ` • Move-in: ${enq.moveInDate}` : ''}
                        </div>
                        {enq.message && (
                          <div className="text-slate-600 italic">“{enq.message}”</div>
                        )}
                        {enq.ownerReply && (
                          <div className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 font-semibold mt-1">
                            What Student Got: {enq.ownerReply}
                          </div>
                        )}
                      </div>
                    </div>

                    {onUpdateStudentQuery && (
                      <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
                        <div className="text-xs font-extrabold text-emerald-900">
                          Update Query Status &amp; Record What Student Got
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                          <div className="md:col-span-3">
                            <select
                              aria-label={`Query status for ${enq.studentName}`}
                              value={draft.status}
                              onChange={(e) => setDraftField('status', e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                            >
                              {[
                                'Pending',
                                'Team Contacted',
                                'Visit Scheduled',
                                'Approved',
                                'Seat Confirmed',
                                'Alternative Offered',
                                'Closed / Unavailable',
                              ].map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="md:col-span-6">
                            <input
                              type="text"
                              aria-label={`What student got for ${enq.studentName}`}
                              value={draft.outcomeNote}
                              onChange={(e) => setDraftField('outcomeNote', e.target.value)}
                              placeholder="Enter what student got (e.g. Seat Confirmed in Double AC at ₹8,500/mo, or Visit Scheduled)..."
                              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div className="md:col-span-3 flex justify-end">
                            <button
                              type="button"
                              disabled={savingQueryId === enq.id}
                              onClick={async () => {
                                setSavingQueryId(enq.id);
                                try {
                                  await onUpdateStudentQuery(
                                    enq.id,
                                    draft.status,
                                    draft.outcomeNote
                                  );
                                } catch (err) {
                                  showToast(
                                    err.message || 'Could not update student query.',
                                    'error'
                                  );
                                } finally {
                                  setSavingQueryId('');
                                }
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {savingQueryId === enq.id ? 'Saving...' : 'Save Query & Outcome'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {adminTab === 'feedback' && (
        <div className="space-y-3">
          {feedbacks.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No feedback submitted yet.
            </p>
          ) : (
            feedbacks.map((fb) => (
              <div
                key={fb.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      {fb.userType}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{fb.category}</span>
                    <span className="text-xs font-bold text-amber-500">{fb.rating} ★</span>
                  </div>
                  <p className="text-xs text-slate-700">{fb.message}</p>
                  <div className="text-[11px] text-slate-400">
                    {fb.email || 'Anonymous'} • {fb.createdAt}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleResolveFeedback(fb.id)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 border border-slate-200 text-xs font-bold shrink-0 transition"
                >
                  {fb.status === 'Resolved' ? '✓ Resolved' : 'Mark Resolved'}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {adminTab === 'subscriptions' && (
        <div className="space-y-4">
          {/* Price Package Summary & Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'All', label: `All Packages (${parsedSubscriptions.length})` },
                {
                  id: 'Partner PGs / Hostels',
                  label: `Partner PGs / Hostels — ₹999 (${packageCounts['Partner PGs / Hostels']})`,
                },
                { id: 'Standard', label: `Standard — ₹5,999 (${packageCounts.Standard})` },
                {
                  id: 'Free Listing',
                  label: `Free Listing — ₹0 (${packageCounts['Free Listing']})`,
                },
              ].map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setPackageFilter(pkg.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    packageFilter === pkg.id
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                  }`}
                >
                  {pkg.label}
                </button>
              ))}
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Showing <strong>{filteredSubscriptions.length}</strong> owner queries
            </div>
          </div>

          {filteredSubscriptions.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No owner registration queries match this price package yet.
            </p>
          ) : (
            filteredSubscriptions.map(({ msg, sub }) => {
              const draft = getPaymentDraft(sub);
              const linkedHostel = findLinkedHostel(sub);
              const applicantWaUrl = buildApplicantWhatsAppUrl({
                applicantPhone: sub.phone,
                ownerName: sub.ownerName,
                hostelName: sub.hostelName,
                applicationId: sub.applicationId,
                planName: sub.plan,
                totalPayableInr: sub.totalInr,
              });
              const isFinalApproved = sub.status === 'Final Approved';
              const isRejected = sub.status === 'Rejected';

              return (
                <div
                  key={msg.id}
                  className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-soft space-y-4"
                >
                  {/* Header row */}
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-extrabold tabular-nums">
                          {sub.applicationId}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                            isFinalApproved
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : sub.status === 'Payment Proof Uploaded'
                              ? 'bg-teal-50 border-teal-200 text-teal-800'
                              : sub.status === 'WhatsApp Contacted'
                              ? 'bg-sky-50 border-sky-200 text-sky-800'
                              : isRejected
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {sub.status}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold tabular-nums">
                          {sub.plan} • Bill ₹{Number(sub.totalInr || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-slate-400">{sub.createdAt}</span>
                      </div>

                      <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                        {sub.hostelName || 'Hostel Application'} — {sub.ownerName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {sub.city || 'India'}
                        {sub.nearestCollege ? ` • Near ${sub.nearestCollege}` : ''} •{' '}
                        {sub.vacantSeats}/{sub.totalSeats} seats vacant • Phone:{' '}
                        <strong>{sub.phone || 'N/A'}</strong> • Email:{' '}
                        <strong>{sub.email || 'N/A'}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setBillPrefill({
                            key: `${sub.applicationId}-${Date.now()}`,
                            plan: sub.plan || 'Partner PGs / Hostels',
                            details: {
                              ownerName: sub.ownerName || '',
                              hostelName: sub.hostelName || '',
                              city: sub.city || '',
                              nearestCollege: sub.nearestCollege || '',
                              totalSeats: sub.totalSeats ? String(sub.totalSeats) : '40',
                              phone: sub.phone || '',
                            },
                          });
                          setAdminTab('bill-generator');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
                      >
                        <ReceiptText className="w-3.5 h-3.5" />
                        <span>Generate Bill</span>
                      </button>
                      {applicantWaUrl && (
                        <a
                          href={applicantWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Contact on WhatsApp</span>
                        </a>
                      )}
                      {linkedHostel && (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold">
                          Linked Hostel: {linkedHostel.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bill & Included Features Snapshot */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <ReceiptText className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          Bill Payable: ₹{Number(sub.totalInr || 0).toLocaleString('en-IN')} (GST ₹
                          {Number(sub.gstInr || 0).toLocaleString('en-IN')})
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Included: {(sub.includes || []).join(' • ')}
                      </div>
                    </div>
                    {sub.finalApprovedAt && (
                      <div className="text-[11px] font-bold text-emerald-700 shrink-0">
                        ✓ Final Approved ({new Date(sub.finalApprovedAt).toLocaleDateString('en-IN')})
                      </div>
                    )}
                  </div>

                  {/* Payment Verification, Proof Upload & Final Approval Workspace */}
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-emerald-600" />
                        <span>Payment Proof Upload &amp; Final Approval</span>
                      </div>
                      {draft.paymentProofDataUrl && (
                        <a
                          href={draft.paymentProofDataUrl}
                          download={draft.paymentProofName || `payment-proof-${sub.applicationId}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>View / Download Proof ({draft.paymentProofName || 'Uploaded'})</span>
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          UTR / UPI Transaction Ref
                        </label>
                        <input
                          type="text"
                          value={draft.utrNumber}
                          onChange={(e) =>
                            updatePaymentDraft(msg.id, { utrNumber: e.target.value }, sub)
                          }
                          placeholder="e.g. 432198765432"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-slate-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Paid Amount (₹)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={draft.paidAmount}
                          onChange={(e) =>
                            updatePaymentDraft(msg.id, { paidAmount: e.target.value }, sub)
                          }
                          placeholder={String(sub.totalInr || 999)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-slate-900 focus:outline-none tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Payment Date
                        </label>
                        <input
                          type="date"
                          value={draft.paymentDate}
                          onChange={(e) =>
                            updatePaymentDraft(msg.id, { paymentDate: e.target.value }, sub)
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-slate-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Verification Remark
                        </label>
                        <input
                          type="text"
                          value={draft.paymentNote}
                          onChange={(e) =>
                            updatePaymentDraft(msg.id, { paymentNote: e.target.value }, sub)
                          }
                          placeholder="e.g. UPI verified on WhatsApp"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-800 transition">
                          <Upload className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {draft.paymentProofDataUrl
                              ? 'Replace Payment Proof (Image/PDF)'
                              : 'Upload Payment Proof (Image/PDF)'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,application/pdf"
                            onChange={(e) =>
                              handleProofFileSelect(msg.id, e.target.files?.[0], sub)
                            }
                            className="hidden"
                          />
                        </label>

                        {draft.paymentProofDataUrl && draft.paymentProofType !== 'pdf' && (
                          <img
                            src={draft.paymentProofDataUrl}
                            alt={`Payment proof for ${sub.applicationId}`}
                            className="w-12 h-12 rounded-xl object-cover border border-emerald-300 shadow-sm"
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isFinalApproved && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSubscription(msg, sub, 'WhatsApp Contacted')
                            }
                            className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold transition"
                          >
                            Mark WhatsApp Contacted
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSubscription(
                              msg,
                              sub,
                              isFinalApproved ? 'Final Approved' : 'Payment Proof Uploaded'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition"
                        >
                          Save Payment Proof
                        </button>
                        {!isFinalApproved && (
                          <button
                            type="button"
                            onClick={() => handleUpdateSubscription(msg, sub, 'Final Approved')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition shadow-sm"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Upload Proof &amp; Final Approve</span>
                          </button>
                        )}
                        {!isRejected && (
                          <button
                            type="button"
                            onClick={() => handleUpdateSubscription(msg, sub, 'Rejected')}
                            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {adminTab === 'contacts' && (
        <div className="space-y-3">
          {helpdeskMessages.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No contact helpdesk or DPDP grievance messages yet.
            </p>
          ) : (
            helpdeskMessages.map((msg) => {
              const isDpdp = String(msg.locationInfo || '').includes('[DPDP Grievance]');

              return (
                <div
                  key={msg.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isDpdp && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                          DPDP Grievance
                        </span>
                      )}
                      <span className="text-sm font-bold text-slate-900">{msg.name}</span>
                      <span className="text-xs text-slate-500">({msg.email})</span>
                      <span className="text-[11px] text-slate-400">• {msg.createdAt}</span>
                    </div>
                    <div className="text-xs font-semibold text-emerald-700">
                      {msg.locationInfo}
                    </div>
                    <p className="text-xs text-slate-700">{msg.message}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveContact(msg.id, 'Resolved')}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 border border-slate-200 text-xs font-bold transition"
                    >
                      {msg.status === 'Resolved' ? '✓ Resolved' : 'Mark Resolved'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {adminTab === 'bill-generator' && (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-700">
            <strong>Admin-Only Payment Bill Generator:</strong> Generate itemized owner subscription
            bills here and send directly to the owner’s WhatsApp number or download HTML receipts.
            You can also click <strong>Generate Bill</strong> inside{' '}
            <strong>Owner Queries by Package</strong> to prefill any owner application.
          </div>
          <PaymentBillGenerator
            key={billPrefill.key}
            selectedPlan={billPrefill.plan}
            prefillDetails={billPrefill.details}
            adminMode={true}
            showToast={showToast}
          />
        </div>
      )}

      {adminTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-soft space-y-2.5">
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No audit entries yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 border-b border-slate-100 last:border-b-0"
              >
                <span className="text-slate-800 font-medium">{log.action}</span>
                <span className="text-slate-400 shrink-0">
                  {log.admin} • {log.timestamp}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
