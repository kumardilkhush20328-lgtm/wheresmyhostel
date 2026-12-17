import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Heart,
  Lock,
  MapPin,
  Phone,
  MessageCircle,
  Send,
  Share2,
  ShieldCheck,
  Star,
  Video,
  X,
  Utensils,
  Clock,
  Calculator,
  Zap,
} from 'lucide-react';
import {
  assetUrl,
  buildStudentTeamContactUrl,
  buildWhatsAppParentShareUrl,
  computeHostelCosts,
  formatINR,
  getMessSummary,
  getOccupancyStats,
} from '../../utils/formatters';
import { CONTACT_INFO } from '../../data/mockData';
import { containsOffPlatformContact } from '../../utils/chatHelpers';
import { CategoryBadge } from '../common/Badge';
import QueryChatBox from '../common/QueryChatBox';

export default function HostelDetailsModal({
  hostel,
  reviews,
  enquiries = [],
  currentUser,
  isFavorite,
  onToggleFavorite,
  onClose,
  onSubmitEnquiry,
  onSubmitReview,
  onSendQueryChat,
  onRefreshQueries,
  onRequireAuth,
  showToast,
}) {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [includeOptionalMess, setIncludeOptionalMess] = useState(true);
  const [sharingPref, setSharingPref] = useState(hostel.sharingTypes?.[0] || 'Double');
  const [visitType, setVisitType] = useState('In-Person Campus Visit');
  const [moveInDate, setMoveInDate] = useState('2026-12-20');
  const [enquiryMsg, setEnquiryMsg] = useState('');
  const [studentFullName, setStudentFullName] = useState(currentUser?.name || '');
  const [studentPhone, setStudentPhone] = useState(currentUser?.phone || '');
  const [enquiryConsent, setEnquiryConsent] = useState(false);
  const [enquirySubmitted, setEnquirySubmitted] = useState(false);

  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');

  const { occupied, total, available, occupiedPercent } = getOccupancyStats(
    hostel.totalSeats,
    hostel.availableSeats
  );

  const messPlan = hostel.messPlanType || 'Room + Food Included';
  const costs = computeHostelCosts(hostel, includeOptionalMess);
  const activeEnquiry = currentUser
    ? enquiries.find((e) => e.hostelId === hostel.id && e.studentId === currentUser.id) || null
    : null;

  const handleCopySummary = () => {
    const summary = `${hostel.name} — ${formatINR(costs.monthlyRent)}/mo (${getMessSummary(
      hostel
    )}, ${costs.electricityLabel}) • ${hostel.distanceKm} km from ${hostel.nearbyCollege} • ${
      hostel.availableSeats
    } beds vacant • wheresmyhostel.com`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary);
      showToast('Hostel summary copied to clipboard!');
    }
  };

  const handleEnquiryForm = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const resolvedStudentName = (studentFullName || currentUser.name || '').trim();
    if (!resolvedStudentName) {
      showToast('Please enter the student full name before submitting.', 'error');
      return;
    }
    if (containsOffPlatformContact(enquiryMsg)) {
      showToast(
        'Please keep all queries inside WheresMyHostel.com — do not include phone numbers, emails, or external chat links in notes.',
        'error'
      );
      return;
    }
    if (!enquiryConsent) {
      showToast(
        'Please tick the DPDP consent box so WheresMyHostel team can assist your admission.',
        'error'
      );
      return;
    }
    try {
      await onSubmitEnquiry({
        hostelId: hostel.id,
        hostelName: hostel.name,
        ownerId: hostel.ownerId,
        studentId: currentUser.id,
        studentName: resolvedStudentName,
        studentPhone: studentPhone || currentUser.phone || CONTACT_INFO.phoneDisplay,
        sharingPreference: sharingPref,
        visitType,
        moveInDate,
        dpdpConsent: true,
        dpdpConsentAt: new Date().toISOString(),
        message:
          enquiryMsg ||
          `Student ${resolvedStudentName} interested in ${sharingPref} sharing (${visitType}) at ${hostel.name}.`,
      });
      setEnquirySubmitted(true);
    } catch (err) {
      showToast(err?.message || 'Failed to send query.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-elevated my-auto">
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xl px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {hostel.verificationStatus === 'Verified' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified Owner</span>
              </span>
            )}
            <CategoryBadge type={hostel.type} />
            <h2 className="font-display text-sm sm:text-lg font-extrabold text-slate-900 truncate">
              {hostel.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppParentShareUrl(hostel)}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs font-bold text-slate-700 hover:text-emerald-700 transition"
              title="Share hostel details with parents on WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share with Parents</span>
            </a>

            <button
              type="button"
              onClick={handleCopySummary}
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition"
              title="Copy hostel summary"
            >
              <Copy className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              className={`p-2 rounded-xl border transition ${
                isFavorite
                  ? 'bg-rose-50 border-rose-200 text-rose-500'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-rose-500'
              }`}
              title="Save to Favourites"
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!currentUser ? (
          <div className="p-6 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-700">
              <Lock className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Free Student Registration Required
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Register for free in 20 seconds to inspect all rooms, exact address, Google Maps
                location, move-in cost breakdown, seat availability &amp; WheresMyHostel Team
                assisted admission for <strong>{hostel.name}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-xs sm:text-sm transition shadow-sm"
            >
              Register Free / Sign In to Unlock
            </button>
          </div>
        ) : (
          <div className="p-5 sm:p-7 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-3">
              <div className="h-64 sm:h-80 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 relative">
                <img
                  src={assetUrl(hostel.photos?.[activePhotoIdx] || hostel.photos?.[0] || 'images/hostel-double-room.jpg')}
                  alt={hostel.name}
                  className="w-full h-full object-cover"
                />
                {hostel.videoTourAvailable && (
                  <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5 shadow-sm">
                    <Video className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Live WhatsApp Video Tour Available</span>
                  </div>
                )}
              </div>

              {hostel.photos?.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {hostel.photos.map((photo, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                        activePhotoIdx === idx
                          ? 'border-emerald-600 shadow-sm'
                          : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={assetUrl(photo)} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                      {formatINR(hostel.monthlyRent)}
                    </span>
                    <span className="text-xs text-slate-500 font-medium"> / mo room rent</span>
                  </div>
                  <div className="flex items-center gap-1 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span className="text-xs font-bold text-slate-900 tabular-nums">
                      {hostel.rating}
                    </span>
                    <span className="text-[11px] text-slate-400">({hostel.reviewCount})</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                  <div className="grid grid-cols-3 text-center">
                    <div>
                      <div className="text-[11px] text-slate-500">Total Beds</div>
                      <div className="text-base font-extrabold text-slate-900 tabular-nums">
                        {total}
                      </div>
                    </div>
                    <div className="border-x border-slate-100">
                      <div className="text-[11px] text-slate-500">Occupied</div>
                      <div className="text-base font-extrabold text-amber-600 tabular-nums">
                        {occupied}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Vacant Now</div>
                      <div className="text-base font-extrabold text-emerald-600 tabular-nums">
                        {available}
                      </div>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${occupiedPercent}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Move-In Cost Estimator</span>
                    </span>
                    {messPlan === 'Room + Optional Mess' && (
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeOptionalMess}
                          onChange={(e) => setIncludeOptionalMess(e.target.checked)}
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <span>Add Mess</span>
                      </label>
                    )}
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Monthly Room Rent</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatINR(costs.monthlyRent)}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Mess / Food ({messPlan})</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {messPlan === 'Room Only (No Food)'
                        ? 'No In-House Food'
                        : messPlan === 'Room + Optional Mess' && !includeOptionalMess
                        ? 'Opted Out (₹0)'
                        : `${formatINR(costs.messCost)}/mo`}
                    </span>
                  </div>

                  <div className="flex justify-between text-amber-800 bg-amber-50/70 px-2 py-1.5 rounded-lg">
                    <span className="font-semibold flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-600" />
                      <span>Electricity Bill</span>
                    </span>
                    <span className="font-bold text-right">{costs.electricityLabel}</span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Security Deposit (Refundable)</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatINR(costs.deposit)}
                    </span>
                  </div>

                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Student Brokerage / Platform Fee</span>
                    <span>₹0 (Free for Students)</span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                    <span className="font-bold text-slate-900">1st Month Move-In Base Total</span>
                    <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                      {formatINR(costs.moveInTotal)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    100% free for students — WheresMyHostel never takes a single rupee from students.
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={CONTACT_INFO.phoneHref}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Phone className="w-4 h-4 text-emerald-600" />
                    <span>Call Team Desk</span>
                  </a>
                  <a
                    href={buildStudentTeamContactUrl(hostel, studentFullName || currentUser?.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Team</span>
                  </a>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  All Free, Partner &amp; Standard PG queries come to our team &amp; stay inside
                  WheresMyHostel.com. Submit your query below to chat directly with this PG on our
                  website ({CONTACT_INFO.phoneDisplay}).
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
                  About Hostel, Food & Electricity
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {hostel.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5 text-xs">
                    <Utensils className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-slate-400 text-[11px]">Accommodation & Mess</div>
                      <div className="font-bold text-slate-800">{getMessSummary(hostel)}</div>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5 text-xs">
                    <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <div className="text-slate-400 text-[11px]">Electricity Policy</div>
                      <div className="font-bold text-slate-800">{costs.electricityLabel}</div>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5 text-xs">
                    <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-slate-400 text-[11px]">Gate / Curfew</div>
                      <div className="font-bold text-slate-800">
                        {hostel.curfew || '10:30 PM Standard'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">{hostel.address}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        State: {hostel.state} • District: {hostel.district || 'N/A'} • City:{' '}
                        {hostel.city}
                        {hostel.pincode ? ` (PIN ${hostel.pincode})` : ''} • {hostel.distanceKm} km
                        from {hostel.nearbyCollege}
                      </div>
                    </div>
                  </div>
                  <a
                    href={hostel.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 font-bold hover:underline shrink-0 inline-flex items-center gap-1"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider mb-2.5">
                    Room Sharing Options
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {hostel.sharingTypes?.map((s) => (
                      <span
                        key={s}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                      >
                        {s} Sharing
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider mb-2.5">
                    Facilities & Amenities
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {hostel.facilities?.map((f) => (
                      <div
                        key={f}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider mb-1.5">
                    Hostel Rules & Safety Guidelines
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{hostel.rules}</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">
                  Student Reviews ({reviews.length})
                </h3>

                <div className="space-y-3">
                  {reviews.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No reviews yet. Be the first student to share your experience!
                    </p>
                  ) : (
                    reviews.map((r) => (
                      <div
                        key={r.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs font-bold text-slate-900">{r.studentName}</span>
                            {r.college && (
                              <span className="text-[11px] text-slate-500 ml-2">• {r.college}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 text-amber-500">
                            {Array.from({ length: r.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-current" />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{r.comment}</p>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!revComment.trim()) return;
                    onSubmitReview(hostel.id, revRating, revComment);
                    setRevComment('');
                  }}
                  className="pt-3 border-t border-slate-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Write a Review</span>
                    <select
                      value={revRating}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 font-bold"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★ Rating
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share honest feedback about rooms, mess & safety..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs transition"
                    >
                      Post
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 h-fit space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Send Name &amp; Request Admission
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Team-assisted by WheresMyHostel ({CONTACT_INFO.phoneDisplay}) • ₹0 Fee for Students
                  </p>
                </div>
              </div>

              {activeEnquiry || enquirySubmitted ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                    <div className="text-sm font-bold text-slate-900">
                      Name &amp; Request Sent to Team!
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Chat with this PG &amp; our team right here inside WheresMyHostel.com or anytime from{' '}
                      <strong>My Requests</strong>.
                    </p>
                  </div>
                  {activeEnquiry && (
                    <QueryChatBox
                      enquiry={activeEnquiry}
                      viewerRole="student"
                      onSendMessage={onSendQueryChat}
                      onRefreshChat={onRefreshQueries}
                      showToast={showToast}
                      compact
                    />
                  )}
                </div>
              ) : (
                <form onSubmit={handleEnquiryForm} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="enquiry-student-name"
                      className="text-[11px] text-slate-600 font-semibold"
                    >
                      Student Full Name * (Required per student)
                    </label>
                    <input
                      id="enquiry-student-name"
                      required
                      type="text"
                      value={studentFullName}
                      onChange={(e) => setStudentFullName(e.target.value)}
                      placeholder="Enter applicant student full name"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                      Visit Preference
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {['In-Person Campus Visit', 'Live Video Tour'].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setVisitType(mode)}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                            visitType === mode
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {mode === 'Live Video Tour' ? 'Video Tour' : 'In-Person Visit'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">
                      Preferred Room Sharing
                    </label>
                    <select
                      value={sharingPref}
                      onChange={(e) => setSharingPref(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    >
                      {hostel.sharingTypes?.map((s) => (
                        <option key={s} value={s}>
                          {s} Sharing
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">
                      Expected Move-In Date
                    </label>
                    <input
                      type="date"
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">
                      Your Contact Number
                    </label>
                    <input
                      required
                      type="tel"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      placeholder="+91 XXXXX XXXXX"
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold">
                      College, Course or Notes for Our Team
                    </label>
                    <textarea
                      rows={3}
                      value={enquiryMsg}
                      onChange={(e) => setEnquiryMsg(e.target.value)}
                      placeholder="Mention your college name, course, or preferred visit schedule..."
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={enquiryConsent}
                      onChange={(e) => setEnquiryConsent(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600"
                    />
                    <span>
                      I freely consent (DPDP Act 2023) to share my student name, phone, and hostel
                      preference with the <strong>WheresMyHostel Admission Team</strong> to
                      coordinate my stay (100% Free / ₹0 for students).
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm transition"
                  >
                    {currentUser ? 'Send Name to Our Team' : 'Sign In to Send Name'}
                  </button>
                </form>
              )}

              <div className="p-3 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
                <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Owner Residence Certificate and Government ID PDF credentials are reviewed by
                  WheresMyHostel Admins and kept strictly confidential.
                </span>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
