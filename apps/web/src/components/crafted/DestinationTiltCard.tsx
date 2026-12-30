import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { PlacePhotoTheme } from "@/data/placePhotos";
import { useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface DestinationTiltCardProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  imageAlt: string;
  theme?: PlacePhotoTheme;
  motifLabel?: string;
  badgeText?: string;
  topRightSlot?: ReactNode;
  children?: ReactNode;
  footerSlot?: ReactNode;
  isActive?: boolean;
  aspectClassName?: string;
  className?: string;
  dataTestId?: string;
}

interface FallbackPalette {
  readonly bg: string;
  readonly stroke: string;
  readonly ridgeFill: string;
  readonly accent: string;
  readonly captionClass: string;
}

const MAX_TILT_DEG = 4;
const RESET_TRANSITION = "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";

const FALLBACK_PALETTES: Readonly<Record<PlacePhotoTheme, FallbackPalette>> = {
  tea: {
    bg: "#E8EFEA",
    stroke: "#1B5E3F",
    ridgeFill: "rgba(27, 94, 63, 0.10)",
    accent: "#9A5B10",
    captionClass: "text-[#1B5E3F]",
  },
  hill: {
    bg: "#E6ECEB",
    stroke: "#132625",
    ridgeFill: "rgba(19, 38, 37, 0.09)",
    accent: "#9A5B10",
    captionClass: "text-[#132625]",
  },
  forest: {
    bg: "#ECEFE7",
    stroke: "#1B5E3F",
    ridgeFill: "rgba(27, 94, 63, 0.12)",
    accent: "#9A5B10",
    captionClass: "text-[#1B5E3F]",
  },
  gateway: {
    bg: "#F4EDE2",
    stroke: "#9A5B10",
    ridgeFill: "rgba(154, 91, 16, 0.10)",
    accent: "#132625",
    captionClass: "text-[#9A5B10]",
  },
};

function canUsePointerTilt(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (
    typeof navigator !== "undefined" &&
    /\bjsdom\b/i.test(navigator.userAgent)
  ) {
    return false;
  }
  if (typeof window.matchMedia !== "function") {
    return false;
  }
  return (
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function ContourFallbackPlate({
  theme,
  motifLabel,
  badgeText,
  highContrast,
}: {
  theme: PlacePhotoTheme;
  motifLabel?: string;
  badgeText?: string;
  highContrast: boolean;
}) {
  const palette = FALLBACK_PALETTES[theme];
  const bg = highContrast ? "#FFFFFF" : palette.bg;
  const stroke = highContrast ? "#132625" : palette.stroke;
  const ridgeFill = highContrast ? "rgba(19, 38, 37, 0.06)" : palette.ridgeFill;
  const accent = highContrast ? "#132625" : palette.accent;
  const captionClass = highContrast ? "text-[#132625]" : palette.captionClass;

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between p-3"
      style={{ backgroundColor: bg }}
      data-testid="destination-photo-fallback"
    >
      <svg
        viewBox="0 0 320 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <circle
          cx="256"
          cy="48"
          r="20"
          stroke={accent}
          strokeOpacity={highContrast ? "0.45" : "0.28"}
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <path
          d="M-12 142 C48 106 106 124 166 86 C222 50 278 74 332 48"
          stroke={stroke}
          strokeOpacity={highContrast ? "0.45" : "0.26"}
          strokeWidth="1.2"
        />
        <path
          d="M-12 162 C54 128 118 148 178 112 C236 78 286 98 332 76 L332 208 L-12 208 Z"
          fill={ridgeFill}
          stroke={stroke}
          strokeOpacity={highContrast ? "0.35" : "0.22"}
          strokeWidth="1.1"
        />
        <path
          d="M-12 180 C68 154 142 168 214 138 C264 118 298 128 332 114"
          stroke={stroke}
          strokeOpacity={highContrast ? "0.32" : "0.18"}
          strokeWidth="1"
        />
      </svg>

      {badgeText ? (
        <span
          className={cn(
            "relative z-10 self-start rounded-full border px-2.5 py-0.5 font-mono-num text-[11px] font-medium",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#132625]/15 bg-[#FFFFFF]/90",
            captionClass
          )}
        >
          {badgeText}
        </span>
      ) : (
        <span />
      )}

      {motifLabel ? (
        <span
          className={cn(
            "relative z-10 font-sans text-[11px] font-medium tracking-wide",
            captionClass
          )}
        >
          {motifLabel}
        </span>
      ) : null}
    </div>
  );
}

export function DestinationTiltCard({
  title,
  subtitle,
  imageUrl,
  imageAlt,
  theme = "hill",
  motifLabel,
  badgeText,
  topRightSlot,
  children,
  footerSlot,
  isActive = false,
  aspectClassName = "aspect-[16/10]",
  className,
  dataTestId,
}: DestinationTiltCardProps) {
  const hookDisableMotion = useShouldDisableMotion();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [pointerFine, setPointerFine] = useState<boolean>(() =>
    canUsePointerTilt()
  );
  const [imgFailed, setImgFailed] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const fineQuery = window.matchMedia("(pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncCapability = () => {
      setPointerFine(fineQuery.matches && !motionQuery.matches);
    };
    syncCapability();

    const canListen =
      typeof fineQuery.addEventListener === "function" &&
      typeof motionQuery.addEventListener === "function";

    if (!canListen) {
      return;
    }

    fineQuery.addEventListener("change", syncCapability);
    motionQuery.addEventListener("change", syncCapability);
    return () => {
      fineQuery.removeEventListener("change", syncCapability);
      motionQuery.removeEventListener("change", syncCapability);
    };
  }, []);

  const tiltEnabled =
    pointerFine &&
    !trailMode &&
    !reduceMotion &&
    !highContrast &&
    !hookDisableMotion;

  useEffect(() => {
    const card = cardRef.current;
    const highlight = highlightRef.current;
    if (!tiltEnabled) {
      if (rafRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (card) {
        card.style.transform = "";
        card.style.transition = "";
      }
      if (highlight) {
        highlight.style.opacity = "0";
      }
    }

    return () => {
      if (rafRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [tiltEnabled]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!tiltEnabled || event.pointerType === "touch") {
      return;
    }
    const card = cardRef.current;
    if (!card) {
      return;
    }

    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const rx = (0.5 - py) * 2 * MAX_TILT_DEG;
    const ry = (px - 0.5) * 2 * MAX_TILT_DEG;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const target = cardRef.current;
      if (!target) {
        return;
      }
      target.style.transition = "none";
      target.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;

      const overlay = highlightRef.current;
      if (overlay) {
        overlay.style.background = `radial-gradient(300px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(201, 122, 27, 0.10), transparent 70%)`;
        overlay.style.opacity = "1";
      }
    });
  };

  const handlePointerReset = () => {
    if (rafRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const card = cardRef.current;
    if (card) {
      card.style.transition = tiltEnabled ? RESET_TRANSITION : "";
      card.style.transform = "";
    }
    const overlay = highlightRef.current;
    if (overlay) {
      overlay.style.opacity = "0";
    }
  };

  const showPhoto = !trailMode && Boolean(imageUrl) && !imgFailed;

  return (
    <article
      ref={cardRef}
      data-testid={dataTestId}
      data-tilt-enabled={tiltEnabled ? "true" : "false"}
      onPointerMove={tiltEnabled ? handlePointerMove : undefined}
      onPointerLeave={tiltEnabled ? handlePointerReset : undefined}
      onPointerCancel={tiltEnabled ? handlePointerReset : undefined}
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-[var(--pothik-surface)] shadow-[var(--pothik-shadow-editorial)] print:bg-[#FFFFFF] print:shadow-none",
        highContrast
          ? isActive
            ? "border-[#1B5E3F] bg-[#FFFFFF] ring-2 ring-[#1B5E3F] shadow-none"
            : "border-[#132625] bg-[#FFFFFF] shadow-none"
          : isActive
            ? "border-[#1B5E3F] ring-1 ring-[#1B5E3F]/20"
            : "border-[color:var(--pothik-hairline)]",
        className
      )}
      style={tiltEnabled ? { transformStyle: "preserve-3d" } : undefined}
    >
      {tiltEnabled ? (
        <div
          ref={highlightRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 transition-opacity duration-200"
        />
      ) : null}

      <div
        className={cn(
          "relative w-full shrink-0 overflow-hidden border-b border-[color:var(--pothik-hairline)] bg-[#F1ECE1]",
          aspectClassName
        )}
      >
        {showPhoto ? (
          <>
            <img
              src={imageUrl}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center"
            />
            {badgeText ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(19, 38, 37, 0) 0%, rgba(19, 38, 37, 0.52) 100%)",
                }}
              />
            ) : null}
            {badgeText ? (
              <span className="absolute bottom-2.5 left-3 z-10 font-mono-num text-[11px] font-medium text-[#FBF9F4]">
                {badgeText}
              </span>
            ) : null}
          </>
        ) : (
          <ContourFallbackPlate
            theme={theme}
            motifLabel={motifLabel}
            badgeText={badgeText}
            highContrast={highContrast}
          />
        )}

        {topRightSlot ? (
          <div className="absolute top-2.5 right-2.5 z-10">{topRightSlot}</div>
        ) : null}
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-between gap-3 bg-[var(--pothik-surface)] p-4">
        <div className="min-w-0 space-y-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-serif text-base font-semibold leading-snug text-[#132625]">
              {title}
            </h3>
            {subtitle ? (
              <p className="text-xs text-[#3B5250]">{subtitle}</p>
            ) : null}
            {showPhoto && motifLabel ? (
              <p className="text-[11px] font-medium text-[#3B5250]">
                {motifLabel}
              </p>
            ) : null}
          </div>

          {children ? <div className="min-w-0 space-y-2">{children}</div> : null}
        </div>

        {footerSlot ? (
          <div className="mt-auto border-t border-[color:var(--pothik-hairline)] pt-3">
            {footerSlot}
          </div>
        ) : null}
      </div>
    </article>
  );
}
