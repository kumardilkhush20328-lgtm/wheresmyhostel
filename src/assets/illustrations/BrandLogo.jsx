import React from 'react';

export default function BrandLogo({ size = 'md', showTagline = true, dark = false }) {
  const iconBox = size === 'sm' ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-2xl';
  const svgSize = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`${iconBox} bg-emerald-600 p-0.5 shadow-sm ring-1 ring-emerald-700/10 flex items-center justify-center shrink-0`}
      >
        <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
          <svg viewBox="0 0 36 36" className={svgSize} fill="none" aria-hidden="true">
            <path
              d="M18 4.5L5.5 14.5V29.5C5.5 30.33 6.17 31 7 31H14V22.5H22V31H29C29.83 31 30.5 30.33 30.5 29.5V14.5L18 4.5Z"
              fill="#ECFDF5"
              stroke="#059669"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="18" cy="14" r="3.2" fill="#059669" />
            <circle cx="18" cy="14" r="1.2" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      <div className="text-left">
        <div
          className={`font-display font-extrabold tracking-tight leading-none ${
            size === 'sm' ? 'text-base' : 'text-base sm:text-lg'
          } ${dark ? 'text-white' : 'text-slate-900'}`}
        >
          wheresmy<span className={dark ? 'text-emerald-400' : 'text-emerald-700'}>hostel</span>
          <span className={`font-semibold text-xs ml-0.5 ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
            .com
          </span>
        </div>
        {showTagline && (
          <div
            className={`text-[11px] font-medium tracking-wide mt-0.5 ${
              dark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Verified Hostels • ₹0 For Students
          </div>
        )}
      </div>
    </div>
  );
}
