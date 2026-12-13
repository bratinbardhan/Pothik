import React from "react";

/**
 * Single source-of-truth Pothik Himalayan crest & Darjeeling tea-leaf badge.
 * Preserves the exact HeroLanding navbar SVG geometry on light or dark surfaces.
 */
export default function PothikLogoMark({
  size = 40,
  variant = "light",
  className = "",
}) {
  const numericSize = Number(size) || 40;
  const svgWidth = Math.round(numericSize * 0.65);
  const svgHeight = Math.round(numericSize * 0.6);

  const badgeClasses =
    variant === "dark"
      ? "bg-[#FBF9F4] border border-[#C97A1B]/60 shadow-[0_2px_10px_rgba(0,0,0,0.22)]"
      : "bg-[#FBF9F4] border border-[#132625]/14 shadow-[0_1px_4px_rgba(19,38,37,0.08)]";

  return (
    <span
      style={{ width: numericSize, height: numericSize }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${badgeClasses} ${className}`.trim()}
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox="0 0 34 30"
        fill="none"
        aria-hidden="true"
      >
        {/* Hand-drawn Himalayan mountain crest */}
        <path
          d="M3,22 L11.5,8.5 L17.5,17 L22,11.5 L30,22"
          fill="none"
          stroke="#132625"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8,22 L12.5,14.5 L16.5,19.5"
          fill="none"
          stroke="#C97A1B"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle hand-drawn Darjeeling tea leaf accent */}
        <path
          d="M20,25 C23,20 28,18.5 31,20.5 C28.5,24.5 24,26.5 20,25 Z"
          fill="#1B5E3F"
        />
        <path
          d="M21,25 C19,21 15.5,20 13.5,22 C15.5,24.5 18.5,26 21,25 Z"
          fill="#1B5E3F"
          fillOpacity="0.72"
        />
      </svg>
    </span>
  );
}
