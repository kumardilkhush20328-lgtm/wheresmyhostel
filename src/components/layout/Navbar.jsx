import React, { useState } from 'react';
import {
  Compass,
  Building2,
  Heart,
  Sparkles,
  LogOut,
  Menu,
  MessageSquarePlus,
  X,
  Search,
} from 'lucide-react';
import BrandLogo from '../../assets/illustrations/BrandLogo';

export default function Navbar({
  activeView,
  onNavigate,
  currentUser,
  enquiriesCount,
  onOpenAuth,
  onOpenFeedback,
  onLogout,
  quickQuery,
  onQuickSearch,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOwnerPlatform =
    activeView === 'for-owners' || activeView === 'owner-dashboard';

  const navLinkClass = (isActive) =>
    `px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
    }`;

  const goTo = (view) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => goTo('home')}
          className="focus:outline-none shrink-0"
        >
          <BrandLogo />
        </button>

        {/* Quick College Keyword Search Bar (Student Site Only) */}
        {!isOwnerPlatform ? (
          <div className="hidden md:flex items-center flex-1 max-w-xs mx-2">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search PGs by college name"
                value={quickQuery}
                onChange={(e) => onQuickSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') goTo('explore');
                }}
                placeholder="Enter college name (e.g. IIT, NIT, DU)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-800 placeholder-slate-500 focus:outline-none transition"
              />
            </div>
          </div>
        ) : (
          <div className="hidden md:flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-800">
            Hostel &amp; PG Owner Platform
          </div>
        )}

        <nav className="hidden lg:flex items-center gap-1">
          {!isOwnerPlatform ? (
            <>
              <button
                type="button"
                onClick={() => goTo('home')}
                className={navLinkClass(activeView === 'home')}
              >
                Home
              </button>

              <button
                type="button"
                onClick={() => goTo('explore')}
                className={navLinkClass(activeView === 'explore')}
              >
                <Compass className="w-4 h-4 text-emerald-600" />
                <span>Explore Hostels</span>
              </button>

              {onOpenFeedback && (
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className={navLinkClass(false)}
                >
                  <MessageSquarePlus className="w-4 h-4 text-emerald-600" />
                  <span>Feedback</span>
                </button>
              )}

              {currentUser?.role === 'student' && (
                <button
                  type="button"
                  onClick={() => goTo('student-dashboard')}
                  className={navLinkClass(activeView === 'student-dashboard')}
                >
                  <Heart className="w-4 h-4 text-emerald-600" />
                  <span>My Requests</span>
                  <span className="ml-0.5 px-1.5 py-0.5 text-[11px] rounded-full bg-emerald-600 text-white font-bold tabular-nums">
                    {enquiriesCount}
                  </span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => goTo('for-owners')}
                className={navLinkClass(activeView === 'for-owners')}
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Owner Plans &amp; Apply</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (currentUser?.role === 'owner') goTo('owner-dashboard');
                  else onOpenAuth('owner');
                }}
                className={navLinkClass(activeView === 'owner-dashboard')}
              >
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span>Owner Portal</span>
              </button>

              <button
                type="button"
                onClick={() => goTo('home')}
                className={navLinkClass(false)}
              >
                <Compass className="w-4 h-4 text-emerald-600" />
                <span>Student Search</span>
              </button>
            </>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {!currentUser || currentUser.role === 'admin' ? (
            <button
              type="button"
              onClick={() => onOpenAuth(isOwnerPlatform ? 'owner' : 'student')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm shadow-sm transition whitespace-nowrap"
            >
              {isOwnerPlatform ? 'Owner Login / Sign Up' : 'Login / Sign Up'}
            </button>
          ) : (
            <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => {
                  if (currentUser.role === 'owner') goTo('owner-dashboard');
                  else goTo('student-dashboard');
                }}
                className="flex items-center gap-2 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                  {currentUser.name.charAt(0)}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-emerald-700 font-bold">
                    {currentUser.role} Portal
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
                className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-white transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="lg:hidden p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-5 space-y-2 shadow-lg">
          {!isOwnerPlatform ? (
            <>
              <button
                type="button"
                onClick={() => goTo('home')}
                className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => goTo('explore')}
                className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Explore Hostels
              </button>

              {onOpenFeedback && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenFeedback();
                  }}
                  className="flex items-center gap-2 w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquarePlus className="w-4 h-4 text-emerald-600" />
                  <span>Feedback</span>
                </button>
              )}

              {currentUser?.role === 'student' && (
                <button
                  type="button"
                  onClick={() => goTo('student-dashboard')}
                  className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-emerald-700 bg-emerald-50"
                >
                  My Requests &amp; Favourites ({enquiriesCount})
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => goTo('for-owners')}
                className={`block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                  activeView === 'for-owners'
                    ? 'text-emerald-700 bg-emerald-50'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Owner Plans &amp; Apply
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (currentUser?.role === 'owner') goTo('owner-dashboard');
                  else onOpenAuth('owner');
                }}
                className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Owner Portal
              </button>
              <button
                type="button"
                onClick={() => goTo('home')}
                className="block w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Student Search
              </button>
            </>
          )}

          <div className="pt-2 border-t border-slate-100">
            {!currentUser || currentUser.role === 'admin' ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth(isOwnerPlatform ? 'owner' : 'student');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm"
              >
                {isOwnerPlatform ? 'Owner Login / Sign Up' : 'Login / Sign Up'}
              </button>
            ) : (
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-xs font-bold text-slate-800">
                  {currentUser.name} ({currentUser.role})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs text-rose-600 font-bold px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
