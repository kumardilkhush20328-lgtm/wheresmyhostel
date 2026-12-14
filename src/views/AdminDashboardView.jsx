import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  MessageCircle,
  ReceiptText,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  cloudHostelAction,
  cloudInteractionAction,
  cloudKycAction,
} from '../services/cloudflareSync';
import { VerificationBadge } from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import { DPDP_INFO } from '../data/mockData';
import { readAndCompressImageFile, readPdfFile } from '../utils/fileHelpers';
import { formatINR } from '../utils/formatters';
import {
  buildApplicantWhatsAppUrl,
  isSubscriptionQueryRecord,
  parseSubscriptionRecord,
  serializeSubscriptionPayload,
} from '../utils/subscriptionHelpers';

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

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <EmptyState
          icon={Lock}
          title="Restricted Admin Control Panel"
          description="Only authorized Platform Admins can access encrypted owner verification documents and approve hostel listings."
          actionLabel="Admin Sign In"
          onAction={onOpenAuth}
        />
      </div>
    );
  }

  const students = users.filter((u) => u.role === 'student');
  const owners = users.filter((u) => u.role === 'owner');
  const verifiedHostels = hostels.filter((h) => h.verificationStatus === 'Verified');
  const pendingHostels = hostels.filter((h) => h.verificationStatus === 'Pending');
  const rejectedHostels = hostels.filter((h) => h.verificationStatus === 'Rejected');
  const subscriptionQueries = contactMessages.filter((msg) => isSubscriptionQueryRecord(msg));
  const helpdeskMessages = contactMessages.filter((msg) => !isSubscriptionQueryRecord(msg));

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
          { id: 'subscriptions', label: `Subscription Queries (${subscriptionQueries.length})` },
          { id: 'hostels', label: `All Hostels / PGs (${hostels.length})` },
          { id: 'users', label: `Accounts (${users.length})` },
          { id: 'feedback', label: `Feedback & Reports (${feedbacks.length})` },
          { id: 'contacts', label: `Contact & DPDP Helpdesk (${helpdeskMessages.length})` },
          { id: 'audit', label: `Audit Log (${auditLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAdminTab(t.id)}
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
        <div className="space-y-3">
          {hostels.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No hostels submitted yet.
            </p>
          ) : (
            hostels.map((h) => (
              <div
                key={h.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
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
                        String(h.listingPlan || '').includes('Founding') ||
                        String(h.listingPlan || '').includes('Paid')
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {h.listingPlan || 'Free Listing'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Owner: {h.ownerName} • {h.city}
                    {h.pincode ? ` (${h.pincode})` : ''}
                    {h.district ? `, ${h.district}` : ''}, {h.state} • {formatINR(h.monthlyRent)}/mo
                  </p>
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
                    onClick={() => handleModerateHostel(h, 'delete')}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs transition"
                  >
                    Suspend / Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {adminTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-soft overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-3.5 font-bold">Name</th>
                <th className="p-3.5 font-bold">Role</th>
                <th className="p-3.5 font-bold">Email & Phone</th>
                <th className="p-3.5 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5 font-bold text-slate-900">{u.name}</td>
                  <td className="p-3.5 uppercase text-emerald-700 font-bold">{u.role}</td>
                  <td className="p-3.5 text-slate-600">
                    {u.email} • {u.phone}
                  </td>
                  <td className="p-3.5 text-slate-700 font-medium">
                    {u.verificationStatus || 'Active'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
          {subscriptionQueries.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No hostel subscription queries submitted yet.
            </p>
          ) : (
            subscriptionQueries.map((msg) => {
              const sub = parseSubscriptionRecord(msg);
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
