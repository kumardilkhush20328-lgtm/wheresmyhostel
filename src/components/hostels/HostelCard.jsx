import React from 'react';
import {
  Heart,
  MapPin,
  ShieldCheck,
  Star,
  Scale,
  ArrowUpRight,
  Video,
  Zap,
  Utensils,
  Lock,
  BedDouble,
  IndianRupee,
} from 'lucide-react';
import {
  assetUrl,
  formatINR,
  getElectricitySummary,
  getMessSummary,
  getOccupancyStats,
} from '../../utils/formatters';
import { CategoryBadge } from '../common/Badge';

export default function HostelCard({
  hostel,
  isFavorite,
  onToggleFavorite,
  isCompared,
  onToggleCompare,
  onOpenHostel,
  isAuthenticated = false,
}) {
  const { available, total, occupiedPercent, status } = getOccupancyStats(
    hostel.totalSeats,
    hostel.availableSeats
  );
  const messLabel = getMessSummary(hostel);
  const electricityLabel = getElectricitySummary(hostel);
  const sharingSummary =
    Array.isArray(hostel.sharingTypes) && hostel.sharingTypes.length > 0
      ? hostel.sharingTypes.join(' / ')
      : 'Single / Double';

  return (
    <article className="group bg-white border border-slate-200 hover:border-emerald-400/80 rounded-3xl overflow-hidden shadow-soft hover:shadow-card transition-all duration-300 flex flex-col">
      <div
        onClick={() => onOpenHostel(hostel.id)}
        className="relative h-52 overflow-hidden bg-slate-100 cursor-pointer"
      >
        <img
          src={assetUrl(hostel.photos?.[0] || 'images/hostel-double-room.jpg')}
          alt={`${hostel.name} near ${hostel.nearbyCollege || hostel.city}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/60 via-slate-950/15 to-transparent pointer-events-none" />

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          {hostel.verificationStatus === 'Verified' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md text-emerald-700 font-bold text-[11px] shadow-sm border border-emerald-200/80">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Verified Owner</span>
            </span>
          )}
          <CategoryBadge type={hostel.type} />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(hostel.id);
          }}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md border transition shadow-sm ${
            isFavorite
              ? 'bg-rose-500 border-rose-400 text-white'
              : 'bg-white/90 border-slate-200 text-slate-600 hover:text-rose-500'
          }`}
          title="Save to Favourites"
          aria-label="Save to Favourites"
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200/80 text-[11px] font-bold text-slate-800 shadow-sm">
            {hostel.city}, {hostel.state}
          </span>
          {isAuthenticated && (
            <span
              className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border shadow-sm backdrop-blur-md tabular-nums ${
                status === 'full'
                  ? 'bg-rose-50/95 border-rose-200 text-rose-700'
                  : status === 'filling-fast'
                  ? 'bg-amber-50/95 border-amber-200 text-amber-800'
                  : 'bg-emerald-50/95 border-emerald-200 text-emerald-800'
              }`}
            >
              {available > 0 ? `${available} Beds Left` : 'Full'}
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          {/* 1. PG / Hostel Name */}
          <div className="flex items-start justify-between gap-2">
            <h3
              onClick={() => onOpenHostel(hostel.id)}
              className="font-display font-bold text-base sm:text-lg text-slate-900 group-hover:text-emerald-700 transition cursor-pointer leading-snug"
            >
              {hostel.name}
            </h3>
            <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-lg shrink-0">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span className="text-xs font-bold text-slate-900 tabular-nums">{hostel.rating}</span>
            </div>
          </div>

          {/* 2. Distance from Listed College (First-View Key Info) */}
          <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/90 p-3 flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Distance from Listed College
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug mt-0.5">
                <span className="text-emerald-700 tabular-nums">{hostel.distanceKm} km</span> from{' '}
                {hostel.nearbyCollege}
              </div>
            </div>
          </div>

          {/* 3 & 4. Room Charge & Room Type (First-View Key Info) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <IndianRupee className="w-3 h-3 text-emerald-600" />
                <span>Room Charge</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums leading-tight">
                {formatINR(hostel.monthlyRent)}
                <span className="text-[11px] font-semibold text-slate-600">/mo</span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <BedDouble className="w-3 h-3 text-emerald-600" />
                <span>Room Type</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                {sharingSummary}
              </div>
              <div className="text-[10px] font-semibold text-slate-600">
                {hostel.type} Hostel / PG
              </div>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex items-start gap-2 text-[11px] text-slate-700 leading-relaxed">
              <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Sign in to unlock full details: mess charges, electricity meter policy, live
                vacant beds, exact address &amp; room photos.
              </span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 font-semibold">
                  <Zap className="w-3 h-3 text-amber-600" />
                  <span>{electricityLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                  <Utensils className="w-3 h-3 text-emerald-600" />
                  <span>{messLabel}</span>
                </span>
                {hostel.videoTourAvailable && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                    <Video className="w-3 h-3" />
                    <span>Video Tour</span>
                  </span>
                )}
              </div>

              <div className="pt-0.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Live Bed Occupancy</span>
                  <span className="font-semibold text-slate-700">
                    {available}/{total} vacant
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      status === 'full'
                        ? 'bg-rose-500'
                        : status === 'filling-fast'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${occupiedPercent}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isCompared}
              onChange={() => onToggleCompare(hostel.id)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <Scale className="w-3.5 h-3.5 text-slate-500" />
            <span>Compare</span>
          </label>

          <button
            type="button"
            onClick={() => onOpenHostel(hostel.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm"
          >
            {!isAuthenticated && <Lock className="w-3.5 h-3.5" />}
            <span>{isAuthenticated ? 'View Full Details' : 'Sign In for Full Details'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
