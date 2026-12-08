import React from "react";
import { usePreferences } from "../context/PreferencesContext";

export default function NerWaveDivider() {
  const { highContrast } = usePreferences();

  if (highContrast) {
    return <div className="mx-auto my-4 max-w-7xl border-t-2 border-[#2A4356]" aria-hidden="true" />;
  }

  return (
    <div className="relative mx-auto -my-1 w-full max-w-[1440px] overflow-hidden px-0" aria-hidden="true">
      <svg
        viewBox="0 0 1440 96"
        preserveAspectRatio="none"
        className="block h-16 w-full sm:h-20"
      >
        <defs>
          <linearGradient id="teaSlopeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2E6F40" stopOpacity="0.16" />
            <stop offset="45%" stopColor="#D48822" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#2A4356" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="goldTrailLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2E6F40" stopOpacity="0.25" />
            <stop offset="30%" stopColor="#D48822" stopOpacity="0.7" />
            <stop offset="70%" stopColor="#2E6F40" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#2A4356" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Soft rolling Darjeeling tea-terrace fill */}
        <path
          d="M0,56 C220,18 410,82 690,46 C960,12 1190,74 1440,34 L1440,70 C1180,92 940,38 690,68 C420,96 210,44 0,74 Z"
          fill="url(#teaSlopeGrad)"
        />

        {/* Secondary misty contour ribbon */}
        <path
          d="M0,48 C260,78 520,16 810,50 C1060,78 1260,26 1440,52"
          fill="none"
          stroke="url(#goldTrailLine)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Delicate secondary trail contour */}
        <path
          d="M0,62 C250,32 510,84 820,42 C1080,10 1280,68 1440,42"
          fill="none"
          stroke="#2A4356"
          strokeOpacity="0.16"
          strokeWidth="1.2"
          strokeDasharray="5 7"
        />

        {/* Left Darjeeling Two-Leaves-and-a-Bud botanical accent */}
        <g transform="translate(155, 36)" opacity="0.78">
          <path d="M0,18 C8,6 20,2 30,6 C20,14 10,18 0,18 Z" fill="#2E6F40" />
          <path d="M4,18 C-4,6 -16,4 -24,10 C-14,16 -4,19 4,18 Z" fill="#2E6F40" fillOpacity="0.72" />
          <path d="M2,18 C1,9 3,2 6,-3 C8,3 7,10 2,18 Z" fill="#D48822" />
        </g>

        {/* Right subtle Dooars Royal Bengal Tiger prowling ridge silhouette */}
        <g transform="translate(1165, 22) scale(0.72)" opacity="0.45">
          <path
            d="M12,32 C18,24 28,22 39,23 C48,23 55,18 64,19 C70,20 74,23 79,23 C83,23 86,26 84,29 C81,31 76,30 73,32 L72,41 L66,41 L66,34 C59,34 52,35 46,34 L44,41 L38,41 L39,34 C32,34 26,33 21,34 L18,41 L12,41 L14,34 C7,35 2,38 -4,35 C-10,32 -12,26 -8,22 C-5,20 -3,23 -4,26 C-5,29 0,31 6,30 Z"
            fill="#2A4356"
          />
          {/* Subtle tiger stripe glints in Muga Gold */}
          <path d="M35,24 L33,31 M44,24 L42,32 M53,22 L51,31" stroke="#D48822" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}
