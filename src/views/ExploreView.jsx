import React, { useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Lock,
  MapPin,
  Search,
  LayoutGrid,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import IndiaHubMap from '../assets/illustrations/IndiaHubMap';
import HostelCard from '../components/hostels/HostelCard';
import HostelFilters from '../components/hostels/HostelFilters';
import EmptyState from '../components/common/EmptyState';
import { QUICK_CAMPUS_PILLS } from '../data/mockData';
import { formatINR, getCollegeSuggestions } from '../utils/formatters';

export default function ExploreView({
  hostels,
  allApprovedCount,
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
  filterMessPlan,
  setFilterMessPlan,
  maxBudget,
  setMaxBudget,
  onlyAvailable,
  setOnlyAvailable,
  filterSharing,
  setFilterSharing,
  filterFacilities,
  setFilterFacilities,
  sortBy,
  setSortBy,
  exploreMode,
  setExploreMode,
  onOpenHostel,
  currentUser,
  onToggleFavorite,
  compareIds,
  onToggleCompare,
  onResetFilters,
}) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const activeFilterChips = [
    searchState && { label: `State: ${searchState}`, clear: () => setSearchState('') },
    searchCity && { label: `City: ${searchCity}`, clear: () => setSearchCity('') },
    searchPincode && { label: `PIN: ${searchPincode}`, clear: () => setSearchPincode('') },
    searchDistrict && { label: `District: ${searchDistrict}`, clear: () => setSearchDistrict('') },
    searchCollege && { label: `College: ${searchCollege}`, clear: () => setSearchCollege('') },
    filterType !== 'All' && { label: `Category: ${filterType}`, clear: () => setFilterType('All') },
    filterMessPlan !== 'All' && {
      label: filterMessPlan,
      clear: () => setFilterMessPlan('All'),
    },
    maxBudget < 25000 && {
      label: `Room ≤ ${formatINR(maxBudget)}`,
      clear: () => setMaxBudget(25000),
    },
    onlyAvailable && { label: 'Vacant Beds Only', clear: () => setOnlyAvailable(false) },
    filterSharing !== 'All' && {
      label: `${filterSharing} Sharing`,
      clear: () => setFilterSharing('All'),
    },
    ...filterFacilities.map((f) => ({
      label: f,
      clear: () => setFilterFacilities((prev) => prev.filter((item) => item !== f)),
    })),
  ].filter(Boolean);

  const collegeSuggestions = getCollegeSuggestions(
    hostels,
    QUICK_CAMPUS_PILLS.map((p) => p.label)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Explore Verified Hostels &amp; PGs by College
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Showing <strong className="text-emerald-700">{hostels.length}</strong> of{' '}
            {allApprovedCount} admin-verified listings across India
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-sm">
            <ArrowUpDown className="w-4 h-4 text-emerald-600" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none"
            >
              <option value="featured">Sort: Priority Listings</option>
              <option value="rent-asc">Monthly Rent: Low to High</option>
              <option value="distance-asc">Distance from College: Nearest</option>
              <option value="rating-desc">Highest Student Rating</option>
            </select>
          </div>

          <div className="flex items-center bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setExploreMode('grid')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                exploreMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => setExploreMode('map')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                exploreMode === 'map'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>Map View</span>
            </button>
          </div>

          <button
            type="button"
            aria-expanded={showMobileFilters}
            onClick={() => setShowMobileFilters((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-xs font-bold text-slate-800 shadow-sm transition"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
            <span>{showMobileFilters ? 'Hide Filters' : 'Filters'}</span>
            {activeFilterChips.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold tabular-nums">
                {activeFilterChips.length}
              </span>
            )}
            {showMobileFilters ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </div>

      {/* Prominent Top College Name Search Bar */}
      <div className="bg-white border-2 border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-soft space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label
            htmlFor="explore-college-input"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800 shrink-0"
          >
            <GraduationCap className="w-4 h-4 text-emerald-700" />
            <span>College Name Search:</span>
          </label>
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="explore-college-input"
              type="text"
              list="wmh-explore-college-list"
              value={searchCollege}
              onChange={(e) => setSearchCollege(e.target.value)}
              placeholder="Enter college name (e.g. IIT Delhi, IISER Kalyani, Allen Kota)..."
              className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-emerald-50/40 border border-emerald-200 focus:bg-white focus:border-emerald-600 text-sm text-slate-900 placeholder-slate-500 focus:outline-none transition"
            />
            {searchCollege && (
              <button
                type="button"
                onClick={() => setSearchCollege('')}
                aria-label="Clear college filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <datalist id="wmh-explore-college-list">
              {collegeSuggestions.map((collegeName) => (
                <option key={collegeName} value={collegeName} />
              ))}
            </datalist>
          </div>
        </div>

        {!currentUser && (
          <div className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <strong>First View:</strong> See PG Name, Distance from Listed College, Room Charge
              &amp; Room Type. Select any PG and sign in to view complete room details.
            </span>
          </div>
        )}
      </div>

      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Active Filters:</span>
          {activeFilterChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className={showMobileFilters ? 'lg:col-span-1' : 'hidden lg:block lg:col-span-1'}>
          <HostelFilters
            searchState={searchState}
            setSearchState={setSearchState}
            searchDistrict={searchDistrict}
            setSearchDistrict={setSearchDistrict}
            searchCity={searchCity}
            setSearchCity={setSearchCity}
            searchPincode={searchPincode}
            setSearchPincode={setSearchPincode}
            searchCollege={searchCollege}
            setSearchCollege={setSearchCollege}
            filterType={filterType}
            setFilterType={setFilterType}
            filterMessPlan={filterMessPlan}
            setFilterMessPlan={setFilterMessPlan}
            maxBudget={maxBudget}
            setMaxBudget={setMaxBudget}
            onlyAvailable={onlyAvailable}
            setOnlyAvailable={setOnlyAvailable}
            filterSharing={filterSharing}
            setFilterSharing={setFilterSharing}
            filterFacilities={filterFacilities}
            setFilterFacilities={setFilterFacilities}
            onResetFilters={onResetFilters}
            collegeSuggestions={collegeSuggestions}
          />
        </div>

        <div className="lg:col-span-3">
          {exploreMode === 'map' ? (
            <IndiaHubMap hostels={hostels} onOpenHostel={onOpenHostel} />
          ) : hostels.length === 0 ? (
            <EmptyState
              icon={Search}
              title={
                allApprovedCount === 0
                  ? 'No Verified Hostels Live Yet'
                  : 'No verified hostels match your current filters'
              }
              description={
                allApprovedCount === 0
                  ? 'New document-verified student hostels and PGs are being onboarded near major colleges across India. Check back soon or contact our student support desk.'
                  : 'Try increasing your monthly budget slider or resetting college/city/mess/facility filters to view all verified hostels.'
              }
              actionLabel="Reset All Filters"
              onAction={onResetFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {hostels.map((h) => (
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
        </div>
      </div>
    </div>
  );
}
