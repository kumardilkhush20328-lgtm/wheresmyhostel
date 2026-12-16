import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import {
  StateSelectOptions,
  DistrictSelectOptions,
  CitySelectOptions,
} from '../common/StateCityOptions';
import {
  findLocationByPincode,
  getCitiesForState,
  getDistrictsForState,
} from '../../data/indiaLocations';
import { ALL_FACILITIES, MESS_PLAN_TYPES, SHARING_TYPES } from '../../data/mockData';
import { formatINR } from '../../utils/formatters';

export default function HostelFilters({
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
  onResetFilters,
  collegeSuggestions = [],
}) {
  const pinHint = findLocationByPincode(searchPincode);

  const toggleFacility = (fac) => {
    setFilterFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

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

  return (
    <aside className="space-y-6 bg-white border border-slate-200 rounded-3xl p-5 shadow-soft h-fit">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
          <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
          <span>Smart Filters</span>
        </div>
        <button
          type="button"
          onClick={onResetFilters}
          className="text-xs text-emerald-700 hover:underline font-semibold"
        >
          Reset All
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label
            htmlFor="filter-college-input"
            className="text-xs text-emerald-800 font-extrabold uppercase tracking-wider"
          >
            College Name (Main Keyword)
          </label>
          <input
            id="filter-college-input"
            type="text"
            list="wmh-filter-college-list"
            value={searchCollege}
            onChange={(e) => setSearchCollege(e.target.value)}
            placeholder="Enter college or coaching name"
            className="mt-1 w-full px-3 py-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 focus:bg-white focus:border-emerald-600 text-xs text-slate-900 placeholder-slate-500 focus:outline-none font-medium"
          />
          {collegeSuggestions.length > 0 && (
            <datalist id="wmh-filter-college-list">
              {collegeSuggestions.map((collegeName) => (
                <option key={collegeName} value={collegeName} />
              ))}
            </datalist>
          )}
        </div>

        <div>
          <label htmlFor="filter-state-select" className="text-xs text-slate-700 font-semibold">
            State / UT
          </label>
          <select
            id="filter-state-select"
            value={searchState}
            onChange={(e) => handleStateChange(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
          >
            <StateSelectOptions emptyLabel="All States & UTs" />
          </select>
        </div>

        <div>
          <label htmlFor="filter-district-select" className="text-xs text-slate-700 font-semibold">
            District
          </label>
          <select
            id="filter-district-select"
            value={searchDistrict}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
          >
            <DistrictSelectOptions stateName={searchState} emptyLabel="All Districts" />
          </select>
        </div>

        <div>
          <label htmlFor="filter-city-select" className="text-xs text-slate-700 font-semibold">
            City / Town
          </label>
          <select
            id="filter-city-select"
            value={searchCity}
            onChange={(e) => {
              const nextCity = e.target.value;
              setSearchCity(nextCity);
              if (nextCity) {
                const match = getCitiesForState(searchState).find((c) => c.name === nextCity);
                if (match) {
                  if (!searchState) setSearchState(match.state);
                  if (!searchDistrict && match.district) setSearchDistrict(match.district);
                }
              }
            }}
            className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 focus:outline-none"
          >
            <CitySelectOptions
              stateName={searchState}
              districtName={searchDistrict}
              emptyLabel="All Cities"
            />
          </select>
        </div>

        <div>
          <label className="text-xs text-slate-600 font-semibold">Search by PIN Code</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={searchPincode}
            onChange={(e) => setSearchPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Write 6-digit PIN (e.g. 741235)"
            className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none tabular-nums"
          />
          {pinHint && (
            <div className="text-[10px] font-semibold text-emerald-700 mt-1 truncate">
              {pinHint.exact
                ? `Matches ${pinHint.city}, ${pinHint.state}`
                : `Region: ${pinHint.state}`}
            </div>
          )}
        </div>
      </div>

      <div>
        <label className="text-xs text-slate-600 font-semibold block mb-2">Hostel Category</label>
        <div className="grid grid-cols-2 gap-1.5">
          {['All', 'Boys', 'Girls', 'Unisex'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`py-2 rounded-xl text-xs font-bold border transition ${
                filterType === t
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-xs text-slate-600 font-semibold block mb-2">
          Accommodation & Mess Plan
        </label>
        <select
          value={filterMessPlan}
          onChange={(e) => setFilterMessPlan(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-medium focus:bg-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="All">All Mess Plans (With or Without Food)</option>
          {MESS_PLAN_TYPES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex justify-between text-xs mb-2">
          <span className="text-slate-600 font-semibold">Max Monthly Room Rent</span>
          <span className="text-emerald-700 font-extrabold tabular-nums">
            {formatINR(maxBudget)}
          </span>
        </div>
        <input
          type="range"
          min={3000}
          max={25000}
          step={500}
          value={maxBudget}
          onChange={(e) => setMaxBudget(Number(e.target.value))}
          className="w-full wmh-slider cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-400 mt-1 tabular-nums">
          <span>₹3,000</span>
          <span>₹25,000</span>
        </div>
      </div>

      <label className="flex items-center gap-2.5 text-xs text-slate-700 font-semibold cursor-pointer p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => setOnlyAvailable(e.target.checked)}
          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
        />
        <span>Only show vacant beds</span>
      </label>

      <div>
        <label className="text-xs text-slate-600 font-semibold block mb-2">
          Room Sharing Type
        </label>
        <select
          value={filterSharing}
          onChange={(e) => setFilterSharing(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-medium focus:bg-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="All">All Sharing Types</option>
          {SHARING_TYPES.map((s) => (
            <option key={s} value={s}>
              {s} Sharing
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs text-slate-600 font-semibold block mb-2">
          Facilities & Amenities
        </label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_FACILITIES.map((fac) => {
            const active = filterFacilities.includes(fac);
            return (
              <button
                key={fac}
                type="button"
                onClick={() => toggleFacility(fac)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                  active
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {fac}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
