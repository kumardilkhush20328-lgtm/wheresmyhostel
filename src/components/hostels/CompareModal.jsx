import React from 'react';
import { Scale, X, ShieldCheck } from 'lucide-react';
import { assetUrl, formatINR, getElectricitySummary, getMessSummary } from '../../utils/formatters';

export default function CompareModal({ hostels, onClose, onRemove, onSelectHostel }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full p-6 space-y-6 shadow-elevated my-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                Side-by-Side Hostel Comparison
              </h2>
              <p className="text-xs text-slate-500">
                Compare room rent, mess options, separate electricity policy & deposit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {hostels.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-10">
            Select up to 3 hostels using the Compare checkbox on hostel cards.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-3 px-4 text-slate-500 font-semibold w-48">Feature</th>
                  {hostels.map((h) => (
                    <th key={h.id} className="py-3 px-4 min-w-[220px] align-top">
                      <div className="space-y-2">
                        <img
                          src={assetUrl(h.photos?.[0] || 'images/hostel-double-room.jpg')}
                          alt={h.name}
                          className="w-full h-28 object-cover rounded-2xl border border-slate-100"
                        />
                        <div className="font-bold text-slate-900 line-clamp-1">{h.name}</div>
                        <button
                          type="button"
                          onClick={() => onRemove(h.id)}
                          className="text-[11px] text-rose-600 hover:underline font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Monthly Room Rent</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 font-extrabold text-slate-900 tabular-nums">
                      {formatINR(h.monthlyRent)}/mo
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Mess / Food Plan</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 text-slate-700 font-medium">
                      {getMessSummary(h)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Electricity Billing</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 text-amber-800 font-semibold">
                      {getElectricitySummary(h)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Security Deposit</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 text-slate-700 tabular-nums">
                      {formatINR(h.securityDeposit)} (Refundable)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Admission Assistance Fee</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 font-bold text-amber-700">
                      ₹1,000 / student (Team Assisted)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Vacant Beds</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 font-bold text-slate-900 tabular-nums">
                      {h.availableSeats} / {h.totalSeats} Vacant
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">College Distance</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 text-slate-700">
                      {h.distanceKm} km from {h.nearbyCollege}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Sharing Types</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4 text-slate-700">
                      {h.sharingTypes?.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-slate-500 font-medium">Owner KYC</td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        KYC Verified
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4"></td>
                  {hostels.map((h) => (
                    <td key={h.id} className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectHostel(h.id)}
                        className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-bold text-xs transition"
                      >
                        View Rooms &amp; Details
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
