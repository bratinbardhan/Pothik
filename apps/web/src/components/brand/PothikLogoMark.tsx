import { cn } from "@/utils/cn";

export interface PothikLogoMarkProps {
  size?: number;
  variant?: "light" | "dark";
  className?: string;
}

/**
 * Single source-of-truth Pothik Himalayan crest and Darjeeling tea-leaf badge.
 * Faithfully ported from OG Pothik V2.6 (frontend/src/components/PothikLogoMark.jsx).
 */
export function PothikLogoMark({
  size = 36,
  variant = "light",
  className,
}: PothikLogoMarkProps) {
  const numericSize = Number.isFinite(size) && size > 0 ? Math.round(size) : 36;
  const svgWidth = Math.round(numericSize * 0.65);
  const svgHeight = Math.round(numericSize * 0.6);

  const badgeClasses =
    variant === "dark"
      ? "bg-[#FBF9F4] border border-[#C97A1B]/60 shadow-[0_2px_10px_rgba(19,38,37,0.22)]"
      : "bg-[#FBF9F4] border border-[color:var(--pothik-hairline)] shadow-[0_1px_4px_rgba(19,38,37,0.08)]";

  return (
    <span
      aria-hidden="true"
      style={{ width: numericSize, height: numericSize }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        badgeClasses,
        className
      )}
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox="0 0 34 30"
        fill="none"
        aria-hidden="true"
      >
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

export default PothikLogoMark;
