import React from 'react';
import { Heart, Calendar, Compass } from 'lucide-react';
import HostelCard from '../components/hostels/HostelCard';
import EmptyState from '../components/common/EmptyState';
import DpdpPrivacyPanel from '../components/common/DpdpPrivacyPanel';
import QueryChatBox from '../components/common/QueryChatBox';

export default function StudentDashboardView({
  currentUser,
  hostels,
  enquiries,
  onToggleFavorite,
  onOpenHostel,
  onExplore,
  onOpenAuth,
  compareIds,
  onToggleCompare,
  onUpdateProfile,
  onEraseAccount,
  onSubmitGrievance,
  onOpenLegal,
  showToast,
  onSendQueryChat,
  onRefreshQueries,
}) {
  if (!currentUser || currentUser.role !== 'student') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <EmptyState
          icon={Heart}
          title="Student Requests & Favourites"
          description="Sign in as a Student to view your saved hostels and track WheresMyHostel Team updates on your seat requests."
          actionLabel="Student Login / Sign Up"
          onAction={onOpenAuth}
        />
      </div>
    );
  }

  const savedHostels = hostels.filter((h) => (currentUser.favorites || []).includes(h.id));
  const myEnquiries = enquiries.filter((e) => e.studentId === currentUser.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
            Student Portal
          </span>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
            Welcome, {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {currentUser.college || 'Student Account'} • {currentUser.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs transition"
        >
          <Compass className="w-4 h-4" />
          <span>Explore Hostels</span>
        </button>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-extrabold text-slate-900">
          My Seat Enquiries & Visit Requests ({myEnquiries.length})
        </h2>
        {myEnquiries.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500">
            You haven’t sent any student name / seat requests yet. Explore verified hostels and
            send your name via “View Rooms &amp; Details” so our team can assist you.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myEnquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-soft space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">{enq.hostelName}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      ['Approved', 'Confirmed', 'Seat Confirmed'].includes(enq.status)
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : [
                            'PG Replied',
                            'Team Contacted',
                            'Visit Scheduled',
                            'Alternative Offered',
                          ].includes(enq.status)
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : ['Declined', 'Closed / Unavailable'].includes(enq.status)
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {enq.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>{enq.sharingPreference} Sharing</span>
                  {enq.visitType && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                      {enq.visitType}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Move-in: {enq.moveInDate}
                  </span>
                </div>
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  “{enq.message}”
                </p>
                <QueryChatBox
                  enquiry={enq}
                  viewerRole="student"
                  onSendMessage={onSendQueryChat}
                  onRefreshChat={onRefreshQueries}
                  showToast={showToast}
                  compact
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-extrabold text-slate-900">
          Saved Favourite Hostels ({savedHostels.length})
        </h2>
        {savedHostels.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 bg-slate-50 p-6 rounded-2xl border border-slate-200">
            Click the heart icon on any hostel card to save it here for quick comparison.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {savedHostels.map((h) => (
              <HostelCard
                key={h.id}
                hostel={h}
                isFavorite={true}
                onToggleFavorite={onToggleFavorite}
                isCompared={(compareIds || []).includes(h.id)}
                onToggleCompare={onToggleCompare || (() => {})}
                onOpenHostel={onOpenHostel}
                isAuthenticated={true}
              />
            ))}
          </div>
        )}
      </section>

      <DpdpPrivacyPanel
        currentUser={currentUser}
        userEnquiries={myEnquiries}
        onUpdateProfile={onUpdateProfile}
        onEraseAccount={onEraseAccount}
        onSubmitGrievance={onSubmitGrievance}
        onOpenLegal={onOpenLegal}
        showToast={showToast}
      />
    </div>
  );
}
