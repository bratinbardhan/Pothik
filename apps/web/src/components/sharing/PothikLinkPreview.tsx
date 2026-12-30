import { useEffect, useMemo, useState } from "react";
import { PothikLogoMark } from "@/components/brand/PothikLogoMark";
import { getPlacePhotoMeta } from "@/data/placePhotos";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface PothikLinkPreviewMetaItem {
  readonly label: string;
  readonly value: string;
}

export interface PothikLinkPreviewProps {
  title: string;
  subtitle: string;
  shareUrl: string;
  destination: string;
  badgeLabel?: string;
  metaItems?: ReadonlyArray<PothikLinkPreviewMetaItem>;
  className?: string;
}

function formatPreviewDisplayUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return "pothik-planner.vercel.app/plan";
  }
  try {
    const parsed = new URL(trimmed);
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    return pathAndQuery.length > 0 && pathAndQuery !== "/"
      ? `${parsed.host}${pathAndQuery}`
      : parsed.host;
  } catch {
    return trimmed.replace(/^https?:\/\//i, "");
  }
}

export function PothikLinkPreview({
  title,
  subtitle,
  shareUrl,
  destination,
  badgeLabel,
  metaItems,
  className,
}: PothikLinkPreviewProps) {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const photoMeta = useMemo(
    () => getPlacePhotoMeta(destination),
    [destination]
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoMeta.url]);

  const showPhoto = !trailMode && !imgFailed;
  const displayUrl = useMemo(
    () => formatPreviewDisplayUrl(shareUrl),
    [shareUrl]
  );

  return (
    <article
      data-testid="pothik-link-preview"
      className={cn(
        "overflow-hidden rounded-2xl border bg-[var(--pothik-surface)]",
        highContrast
          ? "border-[#132625] bg-[#FFFFFF] shadow-none"
          : "border-[color:var(--pothik-hairline)] shadow-[var(--pothik-shadow-editorial)]",
        className
      )}
    >
      <div className="relative h-36 w-full overflow-hidden border-b border-[color:var(--pothik-hairline)] bg-[#132625] sm:h-40">
        {showPhoto ? (
          <>
            <img
              src={photoMeta.url}
              alt={`${destination.trim() || "Darjeeling"} corridor landscape preview`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(0deg, rgba(19, 38, 37, 0.56) 0%, rgba(19, 38, 37, 0.14) 55%, rgba(19, 38, 37, 0) 100%)",
              }}
            />
          </>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 640 260"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            data-testid="pothik-link-preview-contour-fallback"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <rect width="640" height="260" fill="#132625" />
            <g stroke="#F1ECE1" strokeOpacity="0.22" strokeWidth="1.2">
              <path d="M-24 210 C92 154 206 184 328 128 C448 74 552 124 664 78" />
              <path d="M-24 176 C100 116 218 148 340 94 C458 42 560 92 664 46" />
              <path d="M-24 238 C114 192 232 214 352 164 C470 114 568 158 664 118" />
              <path d="M-24 136 C86 84 192 110 302 64 C418 18 532 54 664 18" />
              <ellipse cx="496" cy="112" rx="84" ry="30" strokeOpacity="0.16" />
              <ellipse cx="496" cy="112" rx="48" ry="16" strokeOpacity="0.2" />
            </g>
          </svg>
        )}

        <div className="relative z-10 flex h-full flex-col justify-between p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#132625]/85 px-2 py-1 pr-2.5 text-[#FBF9F4]">
              <PothikLogoMark size={24} variant="dark" />
              <span className="font-display text-xs font-semibold tracking-tight text-[#FBF9F4]">
                Pothik
              </span>
            </span>

            {badgeLabel ? (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono-num text-[11px] font-medium",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                    : "border-[#F1ECE1]/45 bg-[#FBF9F4]/95 text-[#132625]"
                )}
              >
                {badgeLabel}
              </span>
            ) : null}
          </div>

          <p className="truncate font-sans text-xs font-medium text-[#F1ECE1]">
            {photoMeta.motif}
          </p>
        </div>
      </div>

      <div className="min-w-0 bg-[#FFFFFF] p-4">
        <p className="truncate font-mono-num text-xs text-[#3B5250]">
          {displayUrl}
        </p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-[#132625]">
          {title}
        </h3>
        <p className="mt-1 font-sans text-sm leading-relaxed text-[#3B5250]">
          {subtitle}
        </p>

        {metaItems && metaItems.length > 0 ? (
          <dl className="mt-3 flex flex-wrap gap-1.5">
            {metaItems.map((item) => (
              <div
                key={`${item.label}-${item.value}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
                )}
              >
                <dt className="text-[#3B5250]">{item.label}</dt>
                <dd className="font-mono-num font-semibold text-[#132625]">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </article>
  );
}
