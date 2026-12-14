import React, { useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Plus,
  ReceiptText,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { OWNER_OFFER_CONFIG, OWNER_PORTAL_PLANS } from '../config/ownerOfferConfig';
import {
  ALL_FACILITIES,
  ELECTRICITY_BILLING_MODES,
  MESS_PLAN_TYPES,
  SECONDARY_ID_TYPES,
  SHARING_TYPES,
} from '../data/mockData';
import {
  cloudHostelAction,
  cloudInteractionAction,
  cloudKycAction,
} from '../services/cloudflareSync';
import { readAndCompressImageFile, readPdfFile } from '../utils/fileHelpers';
import {
  assetUrl,
  formatINR,
  getOccupancyStats,
  sanitizeNumericInput,
} from '../utils/formatters';
import {
  buildTeamWhatsAppUrl,
  calculateSubscriptionBill,
  serializeSubscriptionPayload,
} from '../utils/subscriptionHelpers';
import PaymentBillGenerator from '../components/owners/PaymentBillGenerator';
import { VerificationBadge } from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import DpdpPrivacyPanel from '../components/common/DpdpPrivacyPanel';
import { StateSelectOptions } from '../components/common/StateCityOptions';
import {
  findCityByName,
  getCitiesForState,
  getDistrictsForState,
} from '../data/indiaLocations';

const PRESET_PHOTOS = [
  { label: 'Single Studio', path: 'images/hostel-single-studio.jpg' },
  { label: 'Twin Sharing Room', path: 'images/hostel-double-room.jpg' },
  { label: 'Co-Living Study Lounge', path: 'images/hostel-study-lounge.jpg' },
  { label: 'Girls Hostel Suite', path: 'images/hostel-girls-residency.jpg' },
];

const BLANK_HOSTEL_FORM = {
  listingPlan: 'Free Listing',
  name: '',
  type: 'Boys',
  state: '',
  district: '',
  city: '',
  pincode: '',
  address: '',
  mapsUrl: 'https://maps.google.com',
  nearbyCollege: '',
  distanceKm: 0.5,
  totalSeats: 40,
  availableSeats: 10,
  monthlyRent: 8500,
  securityDeposit: 8500,
  messPlanType: MESS_PLAN_TYPES[0],
  foodCharges: '',
  mealType: 'Veg & Non-Veg Options',
  electricityBilling: ELECTRICITY_BILLING_MODES[0],
  electricityUnitRate: 8,
  electricityFixedCharge: '',
  curfew: '10:30 PM',
  videoTourAvailable: true,
  sharingTypes: ['Double', 'Triple'],
  facilities: ['Wi-Fi', 'Food', 'CCTV', 'RO Water', '24×7 Security'],
  rules: 'Gate closes at 10:30 PM. Visitors in reception area only.',
  description: '',
  photoUrl: 'images/hostel-double-room.jpg',
};

function maskIdNumber(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return 'XXXX-0000';
  if (clean.length <= 4) return clean;
  return `XXXX-XXXX-${clean.slice(-4).toUpperCase()}`;
}

export default function OwnerDashboardView({
  currentUser,
  setCurrentUser,
  setUsers,
  hostels,
  setHostels,
  enquiries,
  setEnquiries,
  reviews,
  showToast,
  onOpenAuth,
  isCloudSync,
  onUpdateProfile,
  onWithdrawKyc,
  onEraseAccount,
  onSubmitGrievance,
  onSubmitOwnerApplication,
  onOpenLegal,
}) {
  const [tab, setTab] = useState('listings');
  const [editingHostelId, setEditingHostelId] = useState(null);
  const [customReplies, setCustomReplies] = useState({});
  const [saving, setSaving] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [form, setForm] = useState(BLANK_HOSTEL_FORM);

  const [docForm, setDocForm] = useState(() => ({
    ownerPhotoName: currentUser?.documents?.ownerPhotoName || '',
    ownerPhotoDataUrl: currentUser?.documents?.ownerPhotoDataUrl || '',
    residencePdfName: currentUser?.documents?.residencePdfName || '',
    residencePdfDataUrl: currentUser?.documents?.residencePdfDataUrl || '',
    idProofType: currentUser?.documents?.idProofType || SECONDARY_ID_TYPES[0],
    idProofNumber: currentUser?.documents?.idProofNumber || '',
    idPdfName: currentUser?.documents?.idPdfName || '',
    idPdfDataUrl: currentUser?.documents?.idPdfDataUrl || '',
    isManager: Boolean(currentUser?.isManager),
    managerAuthFileName: currentUser?.documents?.managerAuthFileName || '',
    managerAuthDataUrl: currentUser?.documents?.managerAuthDataUrl || '',
    consentGiven: Boolean(currentUser?.documents?.consentGiven),
  }));

  if (!currentUser || currentUser.role !== 'owner') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <EmptyState
          icon={Building2}
          title="Hostel & PG Owner Portal"
          description="Sign in or register as a Hostel Owner to verify your Residence Certificate and Government ID PDF, manage live seat availability, and receive student enquiries."
          actionLabel="Owner Login / Register"
          onAction={onOpenAuth}
        />
      </div>
    );
  }

  const ownerHostels = hostels.filter((h) => h.ownerId === currentUser.id);
  const ownerEnquiries = enquiries.filter((e) => e.ownerId === currentUser.id);
  const ownerHostelIds = new Set(ownerHostels.map((h) => h.id));
  const ownerReviews = reviews.filter((r) => ownerHostelIds.has(r.hostelId));
  const isOwnerApproved =
    currentUser.verificationStatus === 'Verified' ||
    currentUser.verificationStatus === 'Temporary Verified';

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await readAndCompressImageFile(file, 960);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
      showToast('Room photo compressed and attached!');
    } catch (err) {
      showToast(err.message || 'Could not process image.', 'error');
    }
  };

  const handleSaveHostel = async (e) => {
    e.preventDefault();
    const cleanPin = String(form.pincode || '').replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanPin)) {
      showToast('Please enter a valid 6-digit Indian PIN code (e.g. 741235).', 'error');
      return;
    }
    const totalSeatsNum = Number(form.totalSeats);
    const availableSeatsNum = Number(form.availableSeats);
    const monthlyRentNum = Number(form.monthlyRent);
    if (!Number.isFinite(totalSeatsNum) || totalSeatsNum < 1) {
      showToast('Total seats must be at least 1.', 'error');
      return;
    }
    if (form.availableSeats === '' || !Number.isFinite(availableSeatsNum) || availableSeatsNum < 0) {
      showToast('Please enter valid Available Vacant Seats (0 or more).', 'error');
      return;
    }
    if (availableSeatsNum > totalSeatsNum) {
      showToast('Available seats cannot exceed Total seats.', 'error');
      return;
    }
    if (!Number.isFinite(monthlyRentNum) || monthlyRentNum < 1000) {
      showToast('Monthly Room Rent must be at least ₹1,000.', 'error');
      return;
    }

    const existing = editingHostelId ? hostels.find((h) => h.id === editingHostelId) : null;
    const isRoomOnly = form.messPlanType === 'Room Only (No Food)';
    const chosenPlan = form.listingPlan || 'Free Listing';
    const isPaidPlan =
      String(chosenPlan).includes('Partner') ||
      String(chosenPlan).includes('Pioneer') ||
      String(chosenPlan).includes('Campus') ||
      String(chosenPlan).includes('Founding') ||
      String(chosenPlan).includes('Standard') ||
      String(chosenPlan).includes('Paid');
    const shouldCreateOwnerQuery =
      !existing || String(existing.listingPlan || '') !== chosenPlan;
    const nextSubscriptionStatus =
      isPaidPlan && (!existing || String(existing.listingPlan || '') !== chosenPlan)
        ? 'Pending Payment & Authorisation'
        : existing?.subscriptionStatus || (isPaidPlan ? 'Pending Payment & Authorisation' : '');

    const hostelData = {
      id: editingHostelId || `h-${Date.now()}`,
      ownerId: currentUser.id,
      ownerName: currentUser.name,
      phone: currentUser.phone,
      whatsapp: String(currentUser.whatsapp || currentUser.phone).replace(/\D/g, ''),
      email: currentUser.email,
      name: form.name.trim(),
      type: form.type,
      state: form.state.trim(),
      district: form.district.trim(),
      city: form.city.trim(),
      pincode: cleanPin,
      address: form.address.trim(),
      mapsUrl: form.mapsUrl.trim(),
      coords: {
        x: existing?.coords?.x ?? 50,
        y: existing?.coords?.y ?? 48,
        listingPlan: chosenPlan,
      },
      listingPlan: chosenPlan,
      subscriptionStatus: nextSubscriptionStatus,
      paymentProofRef: existing?.paymentProofRef || '',
      finalApprovedAt: existing?.finalApprovedAt || '',
      nearbyCollege: form.nearbyCollege.trim(),
      distanceKm: Number(form.distanceKm),
      totalSeats: totalSeatsNum,
      availableSeats: availableSeatsNum,
      monthlyRent: monthlyRentNum,
      securityDeposit: Number(form.securityDeposit) || 0,
      messPlanType: form.messPlanType,
      foodCharges: isRoomOnly ? 0 : Number(form.foodCharges) || 0,
      mealType: isRoomOnly ? 'No In-House Mess' : form.mealType,
      electricityBilling: form.electricityBilling,
      electricityUnitRate:
        form.electricityBilling === 'Separate Sub-Meter (Actual Units)'
          ? Number(form.electricityUnitRate) || 0
          : 0,
      electricityFixedCharge:
        form.electricityBilling === 'Fixed Monthly Charge (Extra)'
          ? Number(form.electricityFixedCharge) || 0
          : 0,
      curfew: form.curfew,
      videoTourAvailable: Boolean(form.videoTourAvailable),
      sharingTypes: form.sharingTypes,
      facilities: form.facilities,
      rules: form.rules,
      description: form.description,
      verificationStatus: isOwnerApproved ? 'Verified' : existing?.verificationStatus || 'Pending',
      adminRejectionReason: existing?.adminRejectionReason || '',
      rating: existing?.rating ?? 5.0,
      reviewCount: existing?.reviewCount ?? 0,
      photos: [form.photoUrl || 'images/hostel-double-room.jpg'],
      createdAt: existing?.createdAt || new Date().toISOString().split('T')[0],
    };

    setSaving(true);
    try {
      if (isCloudSync) {
        await cloudHostelAction({ action: 'upsert', hostel: hostelData });
      }

      if (shouldCreateOwnerQuery && onSubmitOwnerApplication) {
        const bill = calculateSubscriptionBill(chosenPlan);
        const appId = `WMH-SUB-${String(Date.now()).slice(-6)}`;
        await onSubmitOwnerApplication({
          name: hostelData.ownerName,
          email: hostelData.email,
          locationInfo: `${hostelData.name} — ${hostelData.city} (Near ${hostelData.nearbyCollege})`,
          message: serializeSubscriptionPayload({
            applicationId: appId,
            hostelId: hostelData.id,
            ownerName: hostelData.ownerName,
            hostelName: hostelData.name,
            city: hostelData.city,
            nearestCollege: hostelData.nearbyCollege,
            totalSeats: hostelData.totalSeats,
            vacantSeats: hostelData.availableSeats,
            phone: hostelData.phone,
            email: hostelData.email,
            plan: bill.plan.name,
            amountInr: bill.subtotalInr,
            gstInr: bill.gstInr,
            totalInr: bill.totalPayableInr,
            paymentMode: `WhatsApp (${OWNER_OFFER_CONFIG.whatsappDisplay})`,
            paymentStatus: isPaidPlan ? 'Pending Payment & Authorisation' : 'Free Listing Submitted',
            includes: bill.includes,
            submittedAt: new Date().toISOString(),
          }),
          dpdpConsent: true,
        });
      }

      if (editingHostelId) {
        setHostels((prev) =>
          prev.map((h) => (h.id === editingHostelId ? { ...h, ...hostelData } : h))
        );
        showToast(
          shouldCreateOwnerQuery && isPaidPlan
            ? `Hostel updated & ${chosenPlan} query logged!`
            : 'Hostel listing & plan updated successfully!'
        );
      } else {
        setHostels((prev) => [hostelData, ...prev]);
        showToast(
          isPaidPlan
            ? `Hostel submitted (${hostelData.listingPlan})! Proceed with Document Verification & Payment.`
            : isOwnerApproved
            ? `Verified Hostel published live (${hostelData.listingPlan})!`
            : `Hostel details filled (${hostelData.listingPlan})! Next: Document Verification.`
        );
      }

      setEditingHostelId(null);
      setForm(BLANK_HOSTEL_FORM);
      setTab('listings');
    } catch (err) {
      showToast(err.message || 'Failed to save hostel listing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSeatUpdate = async (hostelId, deltaAvailable) => {
    const target = hostels.find((h) => h.id === hostelId);
    if (!target) return;
    const nextAvail = Math.min(target.totalSeats, Math.max(0, target.availableSeats + deltaAvailable));

    setHostels((prev) =>
      prev.map((h) => (h.id === hostelId ? { ...h, availableSeats: nextAvail } : h))
    );

    if (isCloudSync) {
      try {
        await cloudHostelAction({ action: 'update-seats', hostelId, availableSeats: nextAvail });
      } catch (err) {
        showToast(err.message || 'Failed to sync seat update.', 'error');
        return;
      }
    }
    showToast('Live seat availability updated!');
  };

  const handleMarkFull = async (hostelId) => {
    setHostels((prev) =>
      prev.map((h) => (h.id === hostelId ? { ...h, availableSeats: 0 } : h))
    );
    if (isCloudSync) {
      try {
        await cloudHostelAction({ action: 'update-seats', hostelId, availableSeats: 0 });
      } catch (err) {
        showToast(err.message || 'Failed to mark hostel full.', 'error');
        return;
      }
    }
    showToast('Hostel marked as FULL (0 vacant beds).');
  };

  const handleDeleteHostel = async (hostelId) => {
    if (isCloudSync) {
      try {
        await cloudHostelAction({ action: 'delete', hostelId });
      } catch (err) {
        showToast(err.message || 'Failed to delete listing.', 'error');
        return;
      }
    }
    setHostels((prev) => prev.filter((h) => h.id !== hostelId));
    showToast('Hostel listing removed.');
  };

  const handleKycPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { name, dataUrl } = await readAndCompressImageFile(file, 720);
      setDocForm((prev) => ({ ...prev, ownerPhotoName: name, ownerPhotoDataUrl: dataUrl }));
      showToast('Owner photo attached!');
    } catch (err) {
      showToast(err.message || 'Invalid photo file.', 'error');
    }
  };

  const handleKycPdfChange = async (e, nameField, dataField, label) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { name, dataUrl } = await readPdfFile(file, 800);
      setDocForm((prev) => ({ ...prev, [nameField]: name, [dataField]: dataUrl }));
      showToast(`${label} PDF attached!`);
    } catch (err) {
      showToast(err.message || 'Please upload a valid PDF under 800 KB.', 'error');
    }
  };

  const handleDocSubmit = async (e) => {
    e.preventDefault();
    if (!docForm.consentGiven) {
      showToast('Please provide consent for secure KYC document verification.', 'error');
      return;
    }
    if (!docForm.ownerPhotoDataUrl || !docForm.residencePdfDataUrl) {
      showToast(
        'Stage 1 requires both your Owner Photo and Residence Certificate in PDF format.',
        'error'
      );
      return;
    }
    if (docForm.isManager && !docForm.managerAuthDataUrl) {
      showToast('Managers must upload an Owner Authorization Letter in PDF format.', 'error');
      return;
    }

    const documents = {
      ownerPhotoName: docForm.ownerPhotoName,
      ownerPhotoDataUrl: docForm.ownerPhotoDataUrl,
      residencePdfName: docForm.residencePdfName,
      residencePdfDataUrl: docForm.residencePdfDataUrl,
      idProofType: docForm.idProofType,
      idProofNumber: docForm.idProofNumber ? maskIdNumber(docForm.idProofNumber) : '',
      idPdfName: docForm.idPdfName,
      idPdfDataUrl: docForm.idPdfDataUrl,
      managerAuthFileName: docForm.isManager ? docForm.managerAuthFileName : '',
      managerAuthDataUrl: docForm.isManager ? docForm.managerAuthDataUrl : '',
      consentGiven: true,
      submittedAt: new Date().toISOString().split('T')[0],
    };

    setSaving(true);
    try {
      let updatedOwner;
      if (isCloudSync) {
        const res = await cloudKycAction({
          action: 'submit',
          userId: currentUser.id,
          isManager: docForm.isManager,
          documents,
        });
        updatedOwner = res.user;
      } else {
        updatedOwner = {
          ...currentUser,
          isManager: docForm.isManager,
          verificationStatus: 'Pending',
          adminFeedback: '',
          documents,
        };
      }

      setCurrentUser(updatedOwner);
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === updatedOwner.id);
        return exists
          ? prev.map((u) => (u.id === updatedOwner.id ? updatedOwner : u))
          : [updatedOwner, ...prev];
      });
      showToast(
        docForm.idPdfDataUrl
          ? 'Residence Certificate & Government ID PDF submitted! Status: Pending Admin Review.'
          : 'Residence Certificate (Photo + PDF) submitted for Temporary Verification review.'
      );
    } catch (err) {
      showToast(err.message || 'Could not submit KYC documents.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEnquiryAction = async (enqId, status, defaultReply) => {
    const ownerReply = customReplies[enqId] || defaultReply;
    if (isCloudSync) {
      try {
        await cloudInteractionAction({
          type: 'enquiry-reply',
          enquiryId: enqId,
          status,
          ownerReply,
        });
      } catch (err) {
        showToast(err.message || 'Failed to update enquiry status.', 'error');
        return;
      }
    }
    setEnquiries((prev) =>
      prev.map((item) => (item.id === enqId ? { ...item, status, ownerReply } : item))
    );
    showToast(
      status === 'Approved' ? 'Student seat request approved!' : 'Request marked declined.'
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Owner KYC Verification Status Banner */}
      <div
        className={`rounded-3xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft ${
          currentUser.verificationStatus === 'Verified'
            ? 'bg-emerald-50 border-emerald-200'
            : currentUser.verificationStatus === 'Temporary Verified'
            ? 'bg-sky-50 border-sky-200'
            : currentUser.verificationStatus === 'Rejected'
            ? 'bg-rose-50 border-rose-200'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Owner KYC & Property Verification:
            </span>
            <VerificationBadge status={currentUser.verificationStatus} size="md" />
          </div>
          <p className="text-xs sm:text-sm text-slate-700">
            {currentUser.verificationStatus === 'Verified'
              ? 'Your Verified Owner badge is active. Your approved listings are publicly visible to students across India.'
              : currentUser.verificationStatus === 'Temporary Verified'
              ? 'Temporary Residence Certificate verification is active — your listings are live! Upload 1 Government ID PDF in Document Verification for the permanent Verified Owner badge.'
              : currentUser.verificationStatus === 'Rejected'
              ? `Admin Feedback: ${
                  currentUser.adminFeedback ||
                  'Please re-upload a clear Residence Certificate (Photo + PDF) and Government ID PDF.'
                }`
              : ownerHostels.length > 0 && Boolean(currentUser?.documents?.residencePdfDataUrl)
              ? 'Submitted — Document Review in Progress.'
              : 'Mandatory KYC required before authorisation. Upload your Residence Certificate (Photo + PDF) and 1 Gov ID PDF in Document Verification.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTab('verification')}
          className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 shrink-0 shadow-sm transition"
        >
          {isOwnerApproved ? 'View / Update KYC Record' : 'Upload / Manage Documents'}
        </button>
      </div>

      {/* Owner Listing & Application Status Tracker */}
      {(() => {
        const hasHostel = ownerHostels.length > 0;
        const hasKycDocs = Boolean(currentUser?.documents?.residencePdfDataUrl);
        const primaryHostel = ownerHostels[0] || null;
        const activePlan = primaryHostel?.listingPlan || 'Not selected yet';
        const activeBill = calculateSubscriptionBill(activePlan);
        const isPaidSelected =
          String(activePlan).includes('Partner') ||
          String(activePlan).includes('Pioneer') ||
          String(activePlan).includes('Campus') ||
          String(activePlan).includes('Founding') ||
          String(activePlan).includes('Standard') ||
          String(activePlan).includes('Paid');
        const subStatus = primaryHostel?.subscriptionStatus || '';
        const isSubFinalApproved =
          subStatus === 'Final Approved' || Boolean(primaryHostel?.finalApprovedAt);
        const statusSummary =
          currentUser.verificationStatus === 'Verified' && hasHostel
            ? 'Authorised & Live Publicly'
            : currentUser.verificationStatus === 'Temporary Verified' && hasHostel
            ? 'Temporarily Live (Upload Gov ID PDF for Permanent Badge)'
            : currentUser.verificationStatus === 'Rejected'
            ? 'Action Needed — Document Review Rejected'
            : hasHostel && hasKycDocs
            ? 'Application Submitted — Under Document Review'
            : hasHostel
            ? 'Details Filled — Pending Document Verification'
            : 'Step 1 Pending — Fill Details & Upload Documents';

        return (
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-soft space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Your Listing Application Status
                </div>
                <div className="font-display font-extrabold text-slate-900 text-base sm:text-lg mt-0.5">
                  {statusSummary}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasHostel && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      isPaidSelected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    Plan: {activePlan}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowBillModal((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 border border-slate-200 text-xs font-bold text-slate-800 hover:text-emerald-800 transition"
                >
                  <ReceiptText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{showBillModal ? 'Hide Payment Bill' : 'Payment Bill Generator'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">1. Details Fill</div>
                <div className={hasHostel ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                  {hasHostel ? `✓ Completed (${activePlan})` : 'Pending'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">2. Document Verification</div>
                <div className={hasKycDocs ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                  {hasKycDocs ? '✓ Docs Uploaded' : 'Upload PDFs'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">3. Document Review</div>
                <div
                  className={
                    isOwnerApproved
                      ? 'text-emerald-700 font-semibold'
                      : currentUser.verificationStatus === 'Rejected'
                      ? 'text-rose-700 font-semibold'
                      : 'text-sky-700 font-semibold'
                  }
                >
                  {isOwnerApproved
                    ? `✓ ${currentUser.verificationStatus}`
                    : currentUser.verificationStatus === 'Rejected'
                    ? 'Rejected'
                    : hasHostel && hasKycDocs
                    ? 'Under Review'
                    : 'Waiting for Step 1 & 2'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">4. Payment</div>
                <div className="text-slate-700 font-semibold">
                  {isPaidSelected
                    ? `₹${activeBill.totalPayableInr.toLocaleString('en-IN')} (${OWNER_OFFER_CONFIG.whatsappDisplay})`
                    : '₹0 (Free Plan)'}
                </div>
                {isPaidSelected && !isSubFinalApproved && (
                  <a
                    href={buildTeamWhatsAppUrl({
                      ownerName: currentUser.name,
                      hostelName: primaryHostel?.name || '',
                      city: primaryHostel?.city || '',
                      phone: currentUser.phone,
                      planName: activePlan,
                      totalPayableInr: activeBill.totalPayableInr,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp Desk →</span>
                  </a>
                )}
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="font-bold text-slate-900">5. Authorisation</div>
                <div
                  className={
                    isSubFinalApproved && isOwnerApproved
                      ? 'text-emerald-700 font-bold'
                      : 'text-slate-600 font-semibold'
                  }
                >
                  {isSubFinalApproved
                    ? `✓ Payment Verified${primaryHostel?.paymentProofRef ? ` (${primaryHostel.paymentProofRef})` : ''}`
                    : isPaidSelected
                    ? subStatus || 'Pending Payment Verification'
                    : isOwnerApproved
                    ? '✓ Authorised Live'
                    : 'Pending Review'}
                </div>
              </div>
            </div>

            {showBillModal && (
              <div className="pt-2">
                <PaymentBillGenerator
                  selectedPlan={activePlan}
                  prefillDetails={{
                    ownerName: currentUser.name,
                    hostelName: primaryHostel?.name || '',
                    city: primaryHostel?.city || '',
                    nearestCollege: primaryHostel?.nearbyCollege || '',
                    totalSeats: primaryHostel?.totalSeats || '40',
                    phone: currentUser.phone,
                  }}
                  compact
                  showToast={showToast}
                />
              </div>
            )}
          </div>
        );
      })()}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
        {[
          { id: 'listings', label: `My Hostels (${ownerHostels.length})`, icon: Building2 },
          {
            id: 'add-hostel',
            label: editingHostelId ? 'Edit Hostel' : '+ Add New Hostel / PG',
            icon: Plus,
          },
          { id: 'verification', label: 'Document Verification', icon: FileCheck2 },
          { id: 'enquiries', label: `Student Requests (${ownerEnquiries.length})`, icon: Users },
          { id: 'profile', label: 'Profile & DPDP Privacy', icon: Star },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              if (t.id === 'add-hostel' && !editingHostelId) setForm(BLANK_HOSTEL_FORM);
              setTab(t.id);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
              tab === t.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <t.icon className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'listings' && (
        <div className="space-y-6">
          {ownerHostels.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No Hostels or PGs Listed Yet"
              description="Add your hostel details, transparent mess plan, electricity terms, and vacant seats so WheresMyHostel's team can assist verified student admissions."
              actionLabel="+ Add Your First Hostel / PG"
              onAction={() => setTab('add-hostel')}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {ownerHostels.map((h) => {
                const { occupied, occupiedPercent } = getOccupancyStats(
                  h.totalSeats,
                  h.availableSeats
                );
                return (
                  <div
                    key={h.id}
                    className="bg-white border border-slate-200 rounded-3xl p-5 shadow-soft space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex gap-3.5 min-w-0">
                        <img
                          src={assetUrl(h.photos?.[0] || 'images/hostel-double-room.jpg')}
                          alt={h.name}
                          className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-slate-100"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                h.verificationStatus === 'Verified'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : h.verificationStatus === 'Rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {h.verificationStatus}
                            </span>
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                String(h.listingPlan || '').includes('Partner') ||
                                String(h.listingPlan || '').includes('Pioneer') ||
                                String(h.listingPlan || '').includes('Campus') ||
                                String(h.listingPlan || '').includes('Founding') ||
                                String(h.listingPlan || '').includes('Paid')
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {h.listingPlan || 'Free Listing'}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-900 text-base truncate">{h.name}</h3>
                          <p className="text-xs text-slate-500">
                            {h.city}
                            {h.pincode ? ` (${h.pincode})` : ''}
                            {h.district ? `, ${h.district}` : ''}, {h.state} •{' '}
                            {formatINR(h.monthlyRent)}/mo
                          </p>
                          <p className="text-[11px] font-semibold text-slate-600 mt-1">
                            Application Status:{' '}
                            <span
                              className={
                                h.verificationStatus === 'Verified'
                                  ? 'text-emerald-700'
                                  : h.verificationStatus === 'Rejected'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }
                            >
                              {h.verificationStatus === 'Verified'
                                ? 'Authorised & Live to Students'
                                : h.verificationStatus === 'Rejected'
                                ? 'Rejected — Update & Re-submit'
                                : 'Submitted — Document & Payment Review'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHostelId(h.id);
                            setForm({
                              listingPlan: h.listingPlan || 'Free Listing',
                              name: h.name,
                              type: h.type,
                              state: h.state,
                              district: h.district || '',
                              city: h.city,
                              pincode: h.pincode || '',
                              address: h.address,
                              mapsUrl: h.mapsUrl || 'https://maps.google.com',
                              nearbyCollege: h.nearbyCollege,
                              distanceKm: h.distanceKm,
                              totalSeats: h.totalSeats,
                              availableSeats: h.availableSeats,
                              monthlyRent: h.monthlyRent,
                              securityDeposit: h.securityDeposit,
                              messPlanType: h.messPlanType || MESS_PLAN_TYPES[0],
                              foodCharges: h.foodCharges ?? 2800,
                              mealType: h.mealType || 'Veg & Non-Veg Options',
                              electricityBilling:
                                h.electricityBilling || ELECTRICITY_BILLING_MODES[0],
                              electricityUnitRate: h.electricityUnitRate ?? 8,
                              electricityFixedCharge: h.electricityFixedCharge ?? 0,
                              curfew: h.curfew || '10:30 PM',
                              videoTourAvailable: h.videoTourAvailable ?? true,
                              sharingTypes: h.sharingTypes || ['Double'],
                              facilities: h.facilities || [],
                              rules: h.rules,
                              description: h.description,
                              photoUrl: h.photos?.[0] || 'images/hostel-double-room.jpg',
                            });
                            setTab('add-hostel');
                          }}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                          title="Edit Listing"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHostel(h.id)}
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                          title="Delete Listing"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {h.adminRejectionReason && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        <strong>Admin Reason:</strong> {h.adminRejectionReason}
                      </div>
                    )}

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                      <div className="grid grid-cols-3 text-center text-xs">
                        <div>
                          <div className="text-slate-500">Total Beds</div>
                          <div className="text-base font-extrabold text-slate-900 tabular-nums">
                            {h.totalSeats}
                          </div>
                        </div>
                        <div className="border-x border-slate-200">
                          <div className="text-slate-500">Occupied (Auto)</div>
                          <div className="text-base font-extrabold text-amber-600 tabular-nums">
                            {occupied}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Available Vacant</div>
                          <div className="text-base font-extrabold text-emerald-700 tabular-nums">
                            {h.availableSeats}
                          </div>
                        </div>
                      </div>

                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${occupiedPercent}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickSeatUpdate(h.id, -1)}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 transition"
                          >
                            -1 Vacant Seat
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickSeatUpdate(h.id, 1)}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 transition"
                          >
                            +1 Vacant Seat
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleMarkFull(h.id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition"
                        >
                          Mark Full
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'add-hostel' && (
        <form
          onSubmit={handleSaveHostel}
          className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-soft space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              {editingHostelId ? 'Edit Hostel / PG Listing' : 'Add New Hostel / PG'}
            </h2>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Occupied Seats = Total Seats − Available Seats (Auto)
            </span>
          </div>

          {/* Step 1: Clear Free vs Paid Plan Setup */}
          <fieldset className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-xs sm:text-sm font-extrabold text-slate-900">
                1. Choose Your Listing Plan (Free vs Paid) *
              </legend>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold tabular-nums">
                Only {OWNER_OFFER_CONFIG.partnerSpotsRemaining} of{' '}
                {OWNER_OFFER_CONFIG.partnerTotalSpots} Partner PGs / Hostels spots left
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {OWNER_PORTAL_PLANS.map((planOption) => {
                const isSelected = (form.listingPlan || 'Free Listing') === planOption.id;
                const isPaid = planOption.id !== 'Free Listing';
                return (
                  <label
                    key={planOption.id}
                    className={`cursor-pointer rounded-2xl p-4 border-2 transition flex flex-col justify-between gap-3 ${
                      isSelected
                        ? isPaid
                          ? 'bg-emerald-50/90 border-emerald-600 shadow-sm'
                          : 'bg-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="hostel-listing-plan"
                            value={planOption.id}
                            checked={isSelected}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, listingPlan: e.target.value }))
                            }
                            className="text-emerald-600 focus:ring-emerald-500"
                          />
                          <div>
                            <div className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                              {isPaid && <Sparkles className="w-3.5 h-3.5 text-emerald-600" />}
                              <span>{planOption.label}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">{planOption.subtitle}</div>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 tabular-nums ${
                            isPaid
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-800 border border-slate-200'
                          }`}
                        >
                          {planOption.priceLabel}
                        </span>
                      </div>

                      {planOption.renewalNote && (
                        <div className="text-[11px] font-semibold text-emerald-800 bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          {planOption.renewalNote}
                        </div>
                      )}

                      <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                        {planOption.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isPaid ? 'text-emerald-600' : 'text-slate-500'
                              }`}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Live Selected Plan Bill Breakdown */}
            {(() => {
              const selectedBill = calculateSubscriptionBill(form.listingPlan || 'Free Listing');
              return (
                <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-900">
                      Bill Summary ({selectedBill.plan.name}): Total Payable ₹
                      {selectedBill.totalPayableInr.toLocaleString('en-IN')} ({OWNER_OFFER_CONFIG.gstNote})
                    </div>
                    <div className="text-slate-600">
                      {selectedBill.plan.isPaid
                        ? 'Pure subscription plan (0% brokerage/commission) • Steps: Details Fill → Document Verification → Document Review → Payment → Payment Verification & Authorisation.'
                        : '₹0 annual charge — Owner pays ₹1,000 brokerage per confirmed student admission (Students pay ₹0).'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBillModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold shrink-0"
                  >
                    <ReceiptText className="w-3.5 h-3.5" />
                    <span>Open Full Bill</span>
                  </button>
                </div>
              );
            })()}
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-slate-700 font-semibold">Hostel / PG Name *</label>
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Green Valley Scholars PG"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Hostel Type *</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              >
                <option value="Boys">Boys</option>
                <option value="Girls">Girls</option>
                <option value="Unisex">Unisex</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Nearby College *</label>
              <input
                required
                type="text"
                value={form.nearbyCollege}
                onChange={(e) => setForm({ ...form, nearbyCollege: e.target.value })}
                placeholder="e.g. IIT Kharagpur / NIT Trichy"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">State / UT *</label>
              <select
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              >
                <StateSelectOptions emptyLabel="Select State or Union Territory" />
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">District *</label>
              <input
                required
                type="text"
                list="wmh-owner-district-list"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="e.g. Nadia, Kota, Patna"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
              <datalist id="wmh-owner-district-list">
                {getDistrictsForState(form.state).map((d) => (
                  <option key={`${d.state}-${d.name}`} value={d.name}>
                    {d.state}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                City / Town (Select or Type) *
              </label>
              <input
                required
                type="text"
                list="wmh-owner-city-list"
                value={form.city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  const match = findCityByName(form.state, nextCity);
                  setForm((prev) => ({
                    ...prev,
                    city: nextCity,
                    district: match?.district && !prev.district ? match.district : prev.district,
                    pincode: match && !prev.pincode ? match.pincode : prev.pincode,
                  }));
                }}
                placeholder="e.g. Kalyani, Pune, Kota"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
              <datalist id="wmh-owner-city-list">
                {(getCitiesForState(form.state, form.district).length > 0
                  ? getCitiesForState(form.state, form.district)
                  : getCitiesForState(form.state)
                ).map((c) => (
                  <option key={`${c.state}-${c.name}`} value={c.name}>
                    {c.pincode} • {c.district || c.state}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                PIN Code (6 Digits) *
              </label>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={form.pincode}
                onChange={(e) =>
                  setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                }
                placeholder="e.g. 741235"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                Distance from College (km) *
              </label>
              <input
                required
                type="number"
                step="0.1"
                min="0.1"
                value={form.distanceKm}
                onChange={(e) => setForm({ ...form, distanceKm: e.target.value })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs text-slate-700 font-semibold">Full Hostel Address *</label>
              <input
                required
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="House/Plot No, Street, Landmark, PIN Code"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Google Maps Link</label>
              <input
                type="url"
                value={form.mapsUrl}
                onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Total Seats *</label>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="[1-9][0-9]*"
                title="Total seats must be at least 1"
                value={form.totalSeats ?? ''}
                onFocus={(e) => {
                  if (String(e.target.value) === '0') e.target.select();
                }}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    totalSeats: sanitizeNumericInput(e.target.value),
                  }))
                }
                placeholder="e.g. 40"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                Available Vacant Seats *
              </label>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                title="Enter 0 or more available seats"
                value={form.availableSeats ?? ''}
                onFocus={(e) => {
                  if (String(e.target.value) === '0') e.target.select();
                }}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    availableSeats: sanitizeNumericInput(e.target.value),
                  }))
                }
                placeholder="e.g. 10"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                Occupied Seats (Auto)
              </label>
              <input
                disabled
                type="text"
                value={Math.max(0, (Number(form.totalSeats) || 0) - (Number(form.availableSeats) || 0))}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-emerald-700 font-bold"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">
                Monthly Room Rent (₹) *
              </label>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="[1-9][0-9]{3,}"
                title="Minimum monthly rent is ₹1000"
                value={form.monthlyRent ?? ''}
                onFocus={(e) => {
                  if (String(e.target.value) === '0') e.target.select();
                }}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    monthlyRent: sanitizeNumericInput(e.target.value),
                  }))
                }
                placeholder="e.g. 8500"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Security Deposit (₹) *</label>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                value={form.securityDeposit ?? ''}
                onFocus={(e) => {
                  if (String(e.target.value) === '0') e.target.select();
                }}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    securityDeposit: sanitizeNumericInput(e.target.value),
                  }))
                }
                placeholder="e.g. 8500 (or 0)"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold">Curfew / Gate Timing</label>
              <input
                type="text"
                value={form.curfew}
                onChange={(e) => setForm({ ...form, curfew: e.target.value })}
                placeholder="e.g. 10:30 PM"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Transparent Mess & Separate Electricity Terms */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Mess Plan & Separate Electricity Billing</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-slate-700 font-semibold">
                  Accommodation & Mess Plan *
                </label>
                <select
                  value={form.messPlanType}
                  onChange={(e) => setForm({ ...form, messPlanType: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                >
                  {MESS_PLAN_TYPES.map((plan) => (
                    <option key={plan} value={plan}>
                      {plan}
                    </option>
                  ))}
                </select>
              </div>

              {form.messPlanType !== 'Room Only (No Food)' && (
                <>
                  <div>
                    <label className="text-xs text-slate-700 font-semibold">
                      Mess / Food Charges (₹/mo)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.foodCharges ?? ''}
                      onFocus={(e) => {
                        if (String(e.target.value) === '0') e.target.select();
                      }}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          foodCharges: sanitizeNumericInput(e.target.value),
                        }))
                      }
                      placeholder="e.g. 2800 (or 0)"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-700 font-semibold">Food Menu Type</label>
                    <input
                      type="text"
                      value={form.mealType}
                      onChange={(e) => setForm({ ...form, mealType: e.target.value })}
                      placeholder="e.g. Pure Veg / Both"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-700 font-semibold">
                  Electricity Billing Policy *
                </label>
                <select
                  value={form.electricityBilling}
                  onChange={(e) => setForm({ ...form, electricityBilling: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                >
                  {ELECTRICITY_BILLING_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              {form.electricityBilling === 'Separate Sub-Meter (Actual Units)' && (
                <div>
                  <label className="text-xs text-slate-700 font-semibold">
                    Rate per Electricity Unit (₹/unit)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.electricityUnitRate ?? ''}
                    onFocus={(e) => {
                      if (String(e.target.value) === '0') e.target.select();
                    }}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        electricityUnitRate: sanitizeNumericInput(e.target.value, true),
                      }))
                    }
                    placeholder="e.g. 8"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              )}

              {form.electricityBilling === 'Fixed Monthly Charge (Extra)' && (
                <div>
                  <label className="text-xs text-slate-700 font-semibold">
                    Fixed Monthly Electricity Charge (₹/mo)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.electricityFixedCharge ?? ''}
                    onFocus={(e) => {
                      if (String(e.target.value) === '0') e.target.select();
                    }}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        electricityFixedCharge: sanitizeNumericInput(e.target.value),
                      }))
                    }
                    placeholder="e.g. 800 (or 0)"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Photo Picker + Local File Upload */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs text-slate-700 font-bold flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-600" />
                <span>Property Cover Photo (Select preset or upload image)</span>
              </label>
              <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-bold text-emerald-700 transition">
                <span>Upload Local Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PRESET_PHOTOS.map((preset) => (
                <button
                  key={preset.path}
                  type="button"
                  onClick={() => setForm({ ...form, photoUrl: preset.path })}
                  className={`p-1.5 rounded-xl border text-left transition ${
                    form.photoUrl === preset.path
                      ? 'border-emerald-600 bg-emerald-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <img
                    src={assetUrl(preset.path)}
                    alt={preset.label}
                    className="w-full h-16 object-cover rounded-lg mb-1"
                  />
                  <div className="text-[11px] font-bold text-slate-700 truncate">
                    {preset.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-2">
                Room Sharing Types
              </label>
              <div className="flex flex-wrap gap-2">
                {SHARING_TYPES.map((s) => {
                  const active = form.sharingTypes.includes(s);
                  return (
                    <button
                      type="button"
                      key={s}
                      onClick={() =>
                        setForm({
                          ...form,
                          sharingTypes: active
                            ? form.sharingTypes.filter((item) => item !== s)
                            : [...form.sharingTypes, s],
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {s} Sharing
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-2">
                Facilities & Amenities
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_FACILITIES.map((f) => {
                  const active = form.facilities.includes(f);
                  return (
                    <button
                      type="button"
                      key={f}
                      onClick={() =>
                        setForm({
                          ...form,
                          facilities: active
                            ? form.facilities.filter((item) => item !== f)
                            : [...form.facilities, f],
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-700 font-semibold">Hostel Rules</label>
              <textarea
                rows={2}
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-700 font-semibold">Hostel Description *</label>
              <textarea
                rows={2}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Highlight room ventilation, mess menu, security, and study atmosphere..."
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setEditingHostelId(null);
                setTab('listings');
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-60 text-white font-extrabold text-xs transition shadow-sm"
            >
              {saving ? 'Saving...' : editingHostelId ? 'Save Changes' : 'Publish Hostel / PG'}
            </button>
          </div>
        </form>
      )}

      {tab === 'verification' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-3xl shadow-soft space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Private Two-Stage Owner KYC Vault</span>
            </div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Residence Certificate (Photo + PDF) & Single Government ID PDF
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Submit your <strong>Residence Certificate</strong> (Owner Photo + PDF) for temporary
              verification, and upload any <strong>ONE Government ID</strong> strictly in PDF
              format for full verification.
            </p>
          </div>

          <form onSubmit={handleDocSubmit} className="space-y-5">
            {/* Stage 1 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/50 border border-sky-200 space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                Stage 1 (Required): Residence Certificate & Owner Photo
              </div>

              <div>
                <label className="text-xs text-slate-700 font-semibold block mb-1.5">
                  1A. Owner Recent Photo (JPG / PNG / WEBP) *
                </label>
                <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-white border border-dashed border-slate-300">
                  <Camera className="w-5 h-5 text-emerald-600 shrink-0" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleKycPhotoChange}
                    className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-emerald-200 file:bg-emerald-50 file:text-emerald-700 file:font-bold"
                  />
                  {docForm.ownerPhotoName && (
                    <span className="text-xs font-semibold text-emerald-700 truncate">
                      ✓ {docForm.ownerPhotoName}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-700 font-semibold block mb-1.5">
                  1B. Residence Certificate (Strictly .PDF under 800 KB) *
                </label>
                <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-white border border-dashed border-slate-300">
                  <Upload className="w-5 h-5 text-emerald-600 shrink-0" />
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) =>
                      handleKycPdfChange(
                        e,
                        'residencePdfName',
                        'residencePdfDataUrl',
                        'Residence Certificate'
                      )
                    }
                    className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-emerald-200 file:bg-emerald-50 file:text-emerald-700 file:font-bold"
                  />
                  {docForm.residencePdfName && (
                    <span className="text-xs font-semibold text-emerald-700 truncate">
                      ✓ {docForm.residencePdfName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Stage 2 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/40 border border-emerald-200 space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Stage 2 (Full Verified Badge): Any 1 Government ID Strictly in PDF
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-700 font-semibold">
                    Select Government ID Type
                  </label>
                  <select
                    value={docForm.idProofType}
                    onChange={(e) => setDocForm({ ...docForm, idProofType: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {SECONDARY_ID_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-semibold">
                    ID Number (Auto-masked)
                  </label>
                  <input
                    type="text"
                    value={docForm.idProofNumber}
                    onChange={(e) => setDocForm({ ...docForm, idProofNumber: e.target.value })}
                    placeholder="Enter ID / PAN Number"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-700 font-semibold block mb-1.5">
                  Upload Government ID Copy (Strictly .PDF under 800 KB)
                </label>
                <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-white border border-dashed border-slate-300">
                  <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) =>
                      handleKycPdfChange(e, 'idPdfName', 'idPdfDataUrl', 'Government ID')
                    }
                    className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-emerald-200 file:bg-emerald-50 file:text-emerald-700 file:font-bold"
                  />
                  {docForm.idPdfName && (
                    <span className="text-xs font-semibold text-emerald-700 truncate">
                      ✓ {docForm.idPdfName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-2.5 text-xs text-slate-800 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={docForm.isManager}
                  onChange={(e) => setDocForm({ ...docForm, isManager: e.target.checked })}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>
                  I am registering as a Hostel Manager (Requires Owner Authorization Letter PDF)
                </span>
              </label>

              {docForm.isManager && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) =>
                      handleKycPdfChange(
                        e,
                        'managerAuthFileName',
                        'managerAuthDataUrl',
                        'Manager Authorization'
                      )
                    }
                    className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-amber-200 file:bg-amber-50 file:text-amber-800 file:font-bold"
                  />
                  {docForm.managerAuthFileName && (
                    <span className="text-xs font-semibold text-emerald-700">
                      ✓ {docForm.managerAuthFileName}
                    </span>
                  )}
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={docForm.consentGiven}
                onChange={(e) => setDocForm({ ...docForm, consentGiven: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-emerald-600"
              />
              <span>
                I freely consent (DPDP Act 2023) to WheresMyHostel.com storing and verifying my
                Residence Certificate and Government ID PDF strictly for verification review. I may
                withdraw consent and purge these files anytime from Profile &amp; DPDP Privacy.
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-60 text-white font-extrabold text-sm transition"
            >
              {saving ? 'Submitting...' : 'Submit Documents for Verification'}
            </button>
          </form>
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            Student Enquiries & Seat Requests ({ownerEnquiries.length})
          </h2>
          {ownerEnquiries.length === 0 ? (
            <p className="text-sm text-slate-500 bg-white p-8 rounded-2xl border border-slate-200">
              No student enquiries received yet.
            </p>
          ) : (
            ownerEnquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{enq.studentName}</span>
                    <span className="text-xs text-slate-600 font-semibold">
                      (Coordinated via WheresMyHostel Team)
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        enq.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : enq.status === 'Declined'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {enq.status}
                    </span>
                    {enq.visitType && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {enq.visitType}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    Hostel: <strong className="text-slate-800">{enq.hostelName}</strong> •{' '}
                    {enq.sharingPreference} Sharing • Move-in: {enq.moveInDate}
                  </div>
                  <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    “{enq.message}”
                  </p>
                  <input
                    type="text"
                    value={customReplies[enq.id] ?? enq.ownerReply ?? ''}
                    onChange={(e) =>
                      setCustomReplies({ ...customReplies, [enq.id]: e.target.value })
                    }
                    placeholder="Optional note for WheresMyHostel Team & student (e.g. visit timing or floor info)..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleEnquiryAction(
                        enq.id,
                        'Approved',
                        'Seat available! Our WheresMyHostel Team will contact you to confirm visit & admission.'
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
                  >
                    Approve Seat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleEnquiryAction(
                        enq.id,
                        'Declined',
                        'Requested sharing category is currently full.'
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700 font-bold text-xs transition"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-soft space-y-3">
              <h3 className="font-display font-bold text-slate-900 text-base">
                Owner Account Profile
              </h3>
              <div className="text-xs sm:text-sm space-y-2.5 text-slate-700">
                <div>
                  <span className="text-slate-400">Full Name:</span>{' '}
                  <strong className="text-slate-900">{currentUser.name}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Email:</span> {currentUser.email}
                </div>
                <div>
                  <span className="text-slate-400">Mobile (Verified):</span> {currentUser.phone}
                </div>
                <div>
                  <span className="text-slate-400">Verification Status:</span>{' '}
                  <VerificationBadge status={currentUser.verificationStatus} />
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-soft space-y-3">
              <h3 className="font-display font-bold text-slate-900 text-base">
                Student Reviews on Your Hostels ({ownerReviews.length})
              </h3>
              {ownerReviews.length === 0 ? (
                <p className="text-xs text-slate-500">No student reviews yet.</p>
              ) : (
                ownerReviews.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="flex justify-between text-xs font-bold text-slate-900">
                      <span>{r.studentName}</span>
                      <span className="text-amber-500">{r.rating} ★</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <DpdpPrivacyPanel
            currentUser={currentUser}
            userEnquiries={ownerEnquiries}
            ownerHostels={ownerHostels}
            onUpdateProfile={onUpdateProfile}
            onWithdrawKyc={async () => {
              await onWithdrawKyc();
              setDocForm((prev) => ({
                ...prev,
                ownerPhotoName: '',
                ownerPhotoDataUrl: '',
                residencePdfName: '',
                residencePdfDataUrl: '',
                idPdfName: '',
                idPdfDataUrl: '',
                managerAuthFileName: '',
                managerAuthDataUrl: '',
                consentGiven: false,
              }));
            }}
            onEraseAccount={onEraseAccount}
            onSubmitGrievance={onSubmitGrievance}
            onOpenLegal={onOpenLegal}
            showToast={showToast}
          />
        </div>
      )}
    </div>
  );
}
