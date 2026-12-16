import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GraduationCap,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  ArrowRight,
  Building2,
  Phone,
  Mail,
  X,
} from 'lucide-react';
import HeroGraphic from '../assets/illustrations/HeroGraphic';
import {
  DirectConnectSvg,
  LiveBedsSvg,
  VerifiedKycSvg,
  ZeroBrokerageSvg,
} from '../assets/illustrations/TrustGraphics';
import HostelCard from '../components/hostels/HostelCard';
import {
  StateSelectOptions,
  DistrictSelectOptions,
  CitySelectOptions,
} from '../components/common/StateCityOptions';
import {
  findLocationByPincode,
  getCitiesForState,
  getDistrictsForState,
} from '../data/indiaLocations';
import { CONTACT_INFO, FAQS, POPULAR_CITIES, QUICK_CAMPUS_PILLS } from '../data/mockData';
import {
  formatINR,
  getCollegeSuggestions,
  matchesCollegeKeyword,
  sortHostelsBySubscriptionPriority,
} from '../utils/formatters';

export default function HomeView({
  approvedHostels,
  reviews,
  searchState,
  setSearchState,
  searchDistrict,
  setSearchDistrict,
  searchCity,
  setSearchCity,
  searchPincode,
  setSearchPincode,
  searchCollege,
  setSearchCollege,
  filterType,
  setFilterType,
  maxBudget,
  setMaxBudget,
  onSearchSubmit,
  onSelectCity,
  onOpenHostel,
  currentUser,
  onToggleFavorite,
  compareIds,
  onToggleCompare,
  onOpenOwnerSignup,
  onOpenForOwners,
  onSubmitContact,
  onOpenLegal,
}) {
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [contactSent, setContactSent] = useState(false);
  const [contactConsent, setContactConsent] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    locationInfo: '',
    message: '',
  });

  const pinHint = findLocationByPincode(searchPincode);
  const collegeSuggestions = getCollegeSuggestions(
    approvedHostels,
    QUICK_CAMPUS_PILLS.map((p) => p.label)
  );
  const homeMatchingHostels = searchCollege.trim()
    ? sortHostelsBySubscriptionPriority(
        approvedHostels.filter((h) => matchesCollegeKeyword(h, searchCollege)),
        searchCollege
      )
    : approvedHostels;

  const handleStateChange = (nextState) => {
    setSearchState(nextState);
    if (nextState && searchDistrict) {
      const validDistrict = getDistrictsForState(nextState).some(
        (d) => d.name.toLowerCase() === searchDistrict.toLowerCase()
      );
      if (!validDistrict) setSearchDistrict('');
    }
    if (nextState && searchCity) {
      const validCity = getCitiesForState(nextState).some(
        (c) => c.name.toLowerCase() === searchCity.toLowerCase()
      );
      if (!validCity) setSearchCity('');
    }
  };

  const handleDistrictChange = (nextDistrict) => {
    setSearchDistrict(nextDistrict);
    let activeState = searchState;
    if (nextDistrict && !activeState) {
      const match = getDistrictsForState('').find((d) => d.name === nextDistrict);
      if (match) {
        activeState = match.state;
        setSearchState(match.state);
      }
    }
    if (nextDistrict && searchCity) {
      const validCity = getCitiesForState(activeState, nextDistrict).some(
        (c) => c.name.toLowerCase() === searchCity.toLowerCase()
      );
      if (!validCity) setSearchCity('');
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactConsent) return;
    await onSubmitContact({ ...contactForm, dpdpConsent: true });
    setContactForm({ name: '', email: '', locationInfo: '', message: '' });
    setContactConsent(false);
    setContactSent(true);
  };

  return (
    <div className="space-y-24 pb-8">
      {/* HERO SECTION */}
      <section className="relative bg-white-grid border-b border-slate-100 pt-10 pb-16 sm:pt-14 sm:pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{CONTACT_INFO.domain} • Document-Verified Student Housing</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                Find Your Verified Hostel Near Campus,{' '}
                <span className="text-emerald-600">₹0 For Students.</span>
              </h1>

              <p className="text-slate-600 text-base sm:text-lg max-w-xl leading-relaxed">
                Enter your college name to see nearby verified PGs with distance, room rent &amp;
                room type upfront. Sign in to unlock full room details — ₹0 fee for students always.
              </p>

              {/* Quick Campus Hub Pills */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Explore Major Student Hubs
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_CAMPUS_PILLS.map((pill) => (
                    <button
                      key={pill.label}
                      type="button"
                      onClick={() => onSelectCity(pill.city, pill.district, pill.state)}
                      className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-xs font-semibold text-slate-700 hover:text-emerald-800 transition shadow-sm"
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Real CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onSearchSubmit}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm transition shadow-sm"
                >
                  <Search className="w-4 h-4" />
                  <span>Browse Hostels</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenOwnerSignup}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 hover:text-emerald-800 font-bold text-xs sm:text-sm transition shadow-sm"
                >
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>List Your Hostel Free</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroGraphic totalVerifiedCount={approvedHostels.length} />
            </div>
          </div>

          {/* Search Bar — College Name Primary Keyword Search */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-elevated space-y-5">
            <div className="pb-5 border-b border-slate-100 space-y-3">
              <label
                htmlFor="home-college-input"
                className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800"
              >
                <GraduationCap className="w-4 h-4 text-emerald-700" />
                <span>Search PGs by College / Coaching Name (Main Keyword)</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="home-college-input"
                    type="text"
                    list="wmh-home-college-list"
                    value={searchCollege}
                    onChange={(e) => setSearchCollege(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onSearchSubmit();
                    }}
                    placeholder="Enter your college name (e.g. IIT Delhi, IISER Kalyani, Allen Kota, DU...)"
                    className="w-full pl-10 pr-9 py-3.5 rounded-2xl bg-emerald-50/40 border-2 border-emerald-200 focus:bg-white focus:border-emerald-600 text-sm sm:text-base font-medium text-slate-900 placeholder-slate-500 focus:outline-none transition"
                  />
                  {searchCollege && (
                    <button
                      type="button"
                      onClick={() => setSearchCollege('')}
                      aria-label="Clear college name"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <datalist id="wmh-home-college-list">
                    {collegeSuggestions.map((collegeName) => (
                      <option key={collegeName} value={collegeName} />
                    ))}
                  </datalist>
                </div>

                <button
                  type="button"
                  onClick={onSearchSubmit}
                  className="px-7 py-3.5 rounded-2xl bg-slate-900 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2 transition shrink-0"
                >
                  <Search className="w-4 h-4" />
                  <span>Find PGs Near College</span>
                </button>
              </div>

              {searchCollege.trim() ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-800">
                    Showing <strong>{homeMatchingHostels.length}</strong> verified PG(s) matching
                    &ldquo;{searchCollege.trim()}&rdquo; — select a PG and sign in for full details.
                  </span>
                  <button
                    type="button"
                    onClick={onSearchSubmit}
                    className="font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Open Full Results Grid</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                collegeSuggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-slate-600 mr-1">Popular Colleges:</span>
                    {collegeSuggestions.slice(0, 6).map((collegeName) => (
                      <button
                        key={collegeName}
                        type="button"
                        onClick={() => setSearchCollege(collegeName)}
                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-800 font-semibold transition"
                      >
                        {collegeName}
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="home-state-select"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  State / UT (Optional)
                </label>
                <select
                  id="home-state-select"
                  value={searchState}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none transition"
                >
                  <StateSelectOptions emptyLabel="All States & UTs" />
                </select>
              </div>

              <div>
                <label
                  htmlFor="home-district-select"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  District (Optional)
                </label>
                <select
                  id="home-district-select"
                  value={searchDistrict}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none transition"
                >
                  <DistrictSelectOptions
                    stateName={searchState}
                    emptyLabel={searchState ? `All Districts in ${searchState}` : 'All Districts'}
                  />
                </select>
              </div>

              <div>
                <label
                  htmlFor="home-city-select"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  City / Town (Optional)
                </label>
                <select
                  id="home-city-select"
                  value={searchCity}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setSearchCity(nextCity);
                    if (nextCity) {
                      const match = getCitiesForState(searchState).find(
                        (c) => c.name === nextCity
                      );
                      if (match) {
                        if (!searchState) setSearchState(match.state);
                        if (!searchDistrict && match.district) setSearchDistrict(match.district);
                      }
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none transition"
                >
                  <CitySelectOptions
                    stateName={searchState}
                    districtName={searchDistrict}
                    emptyLabel={
                      searchDistrict
                        ? `All Cities in ${searchDistrict}`
                        : searchState
                        ? `All Cities in ${searchState}`
                        : 'All Cities in India'
                    }
                  />
                </select>
              </div>

              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Hostel Type
                </span>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                  {['All', 'Boys', 'Girls', 'Unisex'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFilterType(t)}
                      className={`py-2 rounded-lg text-xs font-bold transition ${
                        filterType === t
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="home-pincode-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  PIN Code (Optional)
                </label>
                <input
                  id="home-pincode-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={searchPincode}
                  onChange={(e) => setSearchPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSearchSubmit();
                  }}
                  placeholder="e.g. 741235 / 110001"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 placeholder-slate-500 focus:outline-none transition tabular-nums"
                />
                {pinHint && (
                  <div className="text-[10px] font-semibold text-emerald-700 mt-1 truncate">
                    {pinHint.exact
                      ? `PIN matches ${pinHint.city}, ${pinHint.state}`
                      : `Region: ${pinHint.state} (${pinHint.city} area)`}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <label
                    htmlFor="home-budget-slider"
                    className="font-bold uppercase tracking-wider text-slate-600"
                  >
                    Max Room Rent
                  </label>
                  <span className="text-emerald-700 font-extrabold text-xs tabular-nums">
                    {formatINR(maxBudget)} / mo
                  </span>
                </div>
                <input
                  id="home-budget-slider"
                  type="range"
                  min={3000}
                  max={25000}
                  step={500}
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(Number(e.target.value))}
                  className="w-full wmh-slider cursor-pointer mt-2"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR STUDENT LOCATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Major Education Hubs
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Student Locations Across India
            </h2>
          </div>
          <button
            type="button"
            onClick={onSearchSubmit}
            className="text-sm font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1.5"
          >
            <span>Explore Directory</span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {POPULAR_CITIES.map((loc) => {
            const liveCount = approvedHostels.filter(
              (h) => h.city.toLowerCase() === loc.city.toLowerCase()
            ).length;
            return (
              <button
                key={loc.city}
                type="button"
                onClick={() => onSelectCity(loc.city, loc.district, loc.state)}
                className="group text-left p-5 rounded-2xl bg-white hover:bg-emerald-50/40 border border-slate-200 hover:border-emerald-400 transition-all shadow-soft hover:shadow-card flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                    <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 group-hover:text-emerald-700 transition">
                      {loc.city}
                    </h3>
                    <span className="text-xs text-slate-600 truncate">
                      ({loc.district}, {loc.state})
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{loc.hub}</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold shrink-0">
                  {liveCount > 0 ? `${liveCount} Live` : 'Explore'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* LIVE VERIFIED HOSTELS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Verified Hostels &amp; KYC Checked
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {searchCollege.trim()
                ? `PGs Near "${searchCollege.trim()}" (${homeMatchingHostels.length})`
                : 'Verified Hostels & PGs'}
            </h2>
            {!currentUser && homeMatchingHostels.length > 0 && (
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                First view shows PG Name, Distance from Listed College, Room Charge &amp; Room Type.
                Select any PG to sign in and unlock all details.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {searchCollege.trim() && (
              <button
                type="button"
                onClick={() => setSearchCollege('')}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition"
              >
                Clear College Filter
              </button>
            )}
            <button
              type="button"
              onClick={onSearchSubmit}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 transition shadow-sm"
            >
              Explore All ({approvedHostels.length})
            </button>
          </div>
        </div>

        {homeMatchingHostels.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-3xl p-8 sm:p-12 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-emerald-600 shadow-sm">
              <Building2 className="w-7 h-7" />
            </div>
            <div className="max-w-lg mx-auto space-y-2">
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {searchCollege.trim()
                  ? `No Listed PGs Yet for "${searchCollege.trim()}"`
                  : 'Onboarding Verified Hostels & PGs Across India'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {searchCollege.trim()
                  ? 'Try another college keyword, clear the search filter, or open our Explore Directory to search by city/PIN.'
                  : `Every hostel listed on ${CONTACT_INFO.domain} goes through owner Residence Certificate & Government ID PDF verification before appearing live here.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {searchCollege.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchCollege('')}
                  className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm transition shadow-sm"
                >
                  Show All Verified Hostels
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenOwnerSignup}
                  className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm transition shadow-sm"
                >
                  Register & Verify Your Hostel Free →
                </button>
              )}
              <a
                href={`mailto:${CONTACT_INFO.email}`}
                className="px-6 py-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm transition"
              >
                Request a City Listing
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {homeMatchingHostels.slice(0, 6).map((h) => (
              <HostelCard
                key={h.id}
                hostel={h}
                isFavorite={(currentUser?.favorites || []).includes(h.id)}
                onToggleFavorite={onToggleFavorite}
                isCompared={compareIds.includes(h.id)}
                onToggleCompare={onToggleCompare}
                onOpenHostel={onOpenHostel}
                isAuthenticated={Boolean(currentUser)}
              />
            ))}
          </div>
        )}
      </section>

      {/* MODERN BENTO TRUST SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-12 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-700">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Built for Trust & Clarity</span>
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Why Students & Parents Trust WheresMyHostel
            </h2>
            <p className="text-sm text-slate-600">
              Honest pricing, flexible room/mess choices, and strict owner KYC verification.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                Graphic: VerifiedKycSvg,
                title: 'Residence + Gov ID PDF KYC',
                desc: 'Owners upload Residence Certificate (Photo + PDF) for temporary checks and 1 Gov ID (Aadhaar/PAN/DL/Voter ID) in PDF.',
              },
              {
                Graphic: ZeroBrokerageSvg,
                title: '₹0 For Students & Clear Mess',
                desc: 'We never take a rupee from students. Inspect transparent Room Only or Room + Mess pricing and electricity terms upfront.',
              },
              {
                Graphic: LiveBedsSvg,
                title: 'Live Vacant Bed Tracking',
                desc: 'Inspect real-time Total, Occupied, and Vacant beds updated directly by hostel owners.',
              },
              {
                Graphic: DirectConnectSvg,
                title: 'Team-Assisted Visits & Video Tour',
                desc: 'Send your student name to WheresMyHostel (+91 6291798411) and our team will coordinate visits and admission for you.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-soft space-y-3"
              >
                <div className="mb-2">
                  <item.Graphic />
                </div>
                <h3 className="font-display font-bold text-slate-900 text-base">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-soft flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Own or Manage a Student Hostel / PG?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                Submit your Residence Certificate (Photo + PDF) and any 1 Government ID PDF to
                publish your listing free.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onOpenForOwners && (
                <button
                  type="button"
                  onClick={onOpenForOwners}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs sm:text-sm transition"
                >
                  <span>See Owner Plans &amp; Pricing</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenOwnerSignup}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm shrink-0 transition shadow-sm"
              >
                <span>List Your Hostel Free</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* STUDENT REVIEWS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
            Student Voices
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Verified Student Reviews
          </h2>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-soft max-w-2xl mx-auto space-y-2">
            <p className="text-sm font-bold text-slate-800">
              No student reviews submitted yet.
            </p>
            <p className="text-xs text-slate-500">
              Reviews posted on verified hostel pages will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 3).map((rev) => (
              <div
                key={rev.id}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-soft space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">“{rev.comment}”</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{rev.studentName}</div>
                    <div className="text-xs font-semibold text-emerald-700">{rev.college}</div>
                  </div>
                  <span className="text-[11px] text-slate-400">{rev.date}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* FAQS & DIRECT SUPPORT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
            Got Questions?
          </span>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3 pt-2">
            {FAQS.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-soft"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-bold text-sm text-slate-900 hover:text-emerald-700 transition"
                >
                  <span>{item.q}</span>
                  {openFaqIdx === idx ? (
                    <ChevronUp className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {openFaqIdx === idx && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-soft space-y-5 h-fit">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Direct Student & Owner Helpdesk
            </span>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 mt-1">Contact Us</h2>
            <div className="flex flex-wrap gap-4 pt-2 text-xs font-semibold text-slate-700">
              <a
                href={CONTACT_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 hover:text-emerald-700"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{CONTACT_INFO.phoneDisplay}</span>
              </a>
              <a
                href={`mailto:${CONTACT_INFO.email}`}
                className="inline-flex items-center gap-1.5 hover:text-emerald-700"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span>{CONTACT_INFO.email}</span>
              </a>
            </div>
          </div>

          {contactSent ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="font-bold text-slate-900">Message Received!</div>
              <p className="text-xs text-slate-600">
                Our team ({CONTACT_INFO.email}) will reply shortly.
              </p>
              <button
                type="button"
                onClick={() => setContactSent(false)}
                className="text-xs font-bold text-emerald-700 hover:underline pt-2"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  aria-label="Your Full Name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  placeholder="Your Full Name"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                />
                <input
                  required
                  type="email"
                  aria-label="Email Address"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  placeholder="Email Address"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
                />
              </div>
              <input
                required
                type="text"
                aria-label="City or College Name"
                value={contactForm.locationInfo}
                onChange={(e) => setContactForm({ ...contactForm, locationInfo: e.target.value })}
                placeholder="City / College Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
              <textarea
                required
                rows={3}
                aria-label="Your message"
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                placeholder="How can we assist you?"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-sm text-slate-900 focus:outline-none"
              />
              <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  I consent to WheresMyHostel using my name, email, and message strictly to respond
                  to this helpdesk / grievance request (
                  {onOpenLegal ? (
                    <button
                      type="button"
                      onClick={onOpenLegal}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      DPDP Privacy Notice
                    </button>
                  ) : (
                    'DPDP Act 2023'
                  )}
                  ).
                </span>
              </label>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-extrabold text-sm transition"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
