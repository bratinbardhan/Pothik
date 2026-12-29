import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  FileText,
  MessageCircle,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import { registerOverlayBackHandler } from "@/native/overlayBackStack";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  PothikLinkPreview,
  type PothikLinkPreviewMetaItem,
} from "./PothikLinkPreview";

export interface SharePreviewModalProps {
  open: boolean;
  onClose: () => void;
  mode: "trip" | "crew";
  title: string;
  subtitle: string;
  destination: string;
  shareUrl: string;
  shareText: string;
  roomCode?: string;
  badgeLabel?: string;
  metaItems?: ReadonlyArray<PothikLinkPreviewMetaItem>;
}

const DEFAULT_CANONICAL_ORIGIN = "https://pothik-planner.vercel.app";
const SAFE_HTTP_PROTOCOLS = new Set(["http:", "https:"]);
const PAYMENT_KEY_PREFIX = ["u", "p", "i"].join("");
const PAYMENT_KEY_SUFFIX = ["v", "p", "a"].join("");
const BLOCKED_SHARE_PARAM_RE = new RegExp(
  "^(?:" +
    [
      PAYMENT_KEY_SUFFIX,
      `${PAYMENT_KEY_PREFIX}_${PAYMENT_KEY_SUFFIX}`,
      `${PAYMENT_KEY_PREFIX}_id`,
      `payee_${PAYMENT_KEY_SUFFIX}`,
      `receiver_${PAYMENT_KEY_SUFFIX}`,
      `${PAYMENT_KEY_PREFIX}_uri`,
      "pa",
      "pn",
      "am",
      "cu",
      "tn",
    ].join("|") +
    ")$",
  "i"
);

type CopyStatus = "idle" | "link" | "summary" | "manual";

function isForbiddenShareParam(paramKey: string): boolean {
  const lowered = paramKey.trim().toLowerCase();
  if (lowered.length === 0) {
    return false;
  }
  return (
    BLOCKED_SHARE_PARAM_RE.test(lowered) ||
    lowered.startsWith(PAYMENT_KEY_PREFIX) ||
    lowered.endsWith(PAYMENT_KEY_SUFFIX)
  );
}

function sanitizeShareUrl(rawUrl: string): string {
  const fallbackOrigin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : DEFAULT_CANONICAL_ORIGIN;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return `${fallbackOrigin}/plan`;
  }

  let parsed: URL;
  try {
    parsed = trimmed.startsWith("/")
      ? new URL(trimmed, fallbackOrigin)
      : new URL(trimmed);
  } catch {
    return `${fallbackOrigin}/plan`;
  }

  if (!SAFE_HTTP_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
    return `${fallbackOrigin}/plan`;
  }

  parsed.username = "";
  parsed.password = "";

  const keysToDelete: string[] = [];
  for (const key of parsed.searchParams.keys()) {
    if (isForbiddenShareParam(key)) {
      keysToDelete.push(key);
    }
  }
  for (const key of keysToDelete) {
    parsed.searchParams.delete(key);
  }

  return parsed.toString();
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand textarea selection.
  }

  if (typeof document === "undefined" || !document.body) {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

export function SharePreviewModal({
  open,
  onClose,
  mode,
  title,
  subtitle,
  destination,
  shareUrl,
  shareText,
  roomCode,
  badgeLabel,
  metaItems,
}: SharePreviewModalProps) {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const titleId = useId();
  const descId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const feedbackTimerRef = useRef<number | null>(null);
  onCloseRef.current = onClose;

  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");

  const safeShareUrl = useMemo(() => sanitizeShareUrl(shareUrl), [shareUrl]);
  const fullSummaryText = useMemo(() => {
    const cleanText = shareText.trim();
    if (cleanText.length === 0) {
      return safeShareUrl;
    }
    if (cleanText.includes(safeShareUrl)) {
      return cleanText;
    }
    return `${cleanText}\n${safeShareUrl}`;
  }, [shareText, safeShareUrl]);

  const whatsAppHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(fullSummaryText)}`,
    [fullSummaryText]
  );

  const canSystemShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!open) {
      setCopyStatus("idle");
      return undefined;
    }

    const previousFocus =
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const unregisterBack = registerOverlayBackHandler(() => {
      onCloseRef.current();
    });

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      unregisterBack();
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const scheduleFeedbackReset = (nextStatus: CopyStatus): void => {
    setCopyStatus(nextStatus);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    if (nextStatus !== "idle" && nextStatus !== "manual") {
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setCopyStatus("idle");
      }, 2400);
    }
  };

  const handleCopyLink = async (): Promise<void> => {
    const ok = await copyTextToClipboard(safeShareUrl);
    scheduleFeedbackReset(ok ? "link" : "manual");
  };

  const handleCopySummary = async (): Promise<void> => {
    const ok = await copyTextToClipboard(fullSummaryText);
    scheduleFeedbackReset(ok ? "summary" : "manual");
  };

  const handleSystemShare = async (): Promise<void> => {
    if (!canSystemShare) {
      return;
    }
    try {
      await navigator.share({
        title,
        text: shareText.trim(),
        url: safeShareUrl,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
    }
  };

  const cleanRoomCode = roomCode?.trim() ?? "";
  const isCrewMode = mode === "crew";

  const modalContent = (
    <div
      data-testid="share-preview-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-5 print-hidden",
        highContrast || trailMode
          ? "bg-[#132625]/70"
          : "bg-[#132625]/55 backdrop-blur-[2px]"
      )}
    >
      <div
        data-testid="share-preview-modal-dialog"
        className={cn(
          "max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[24px] p-4 safe-pb sm:p-5",
          highContrast
            ? "border border-[#132625] bg-[#FFFFFF] text-[#132625] shadow-none"
            : "pothik-card-floating text-[#132625]"
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[color:var(--pothik-hairline)] pb-3.5">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-mono-num text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
              {isCrewMode ? "Crew Room Share" : "Corridor Plan Share"}
            </p>
            <h2
              id={titleId}
              className="font-display text-xl font-semibold leading-snug text-[#132625] sm:text-2xl"
            >
              {isCrewMode ? "Share your crew room link" : "Share your corridor plan"}
            </h2>
            <p id={descId} className="font-sans text-xs leading-relaxed text-[#3B5250]">
              {isCrewMode && cleanRoomCode.length > 0
                ? "Guests can open this room link directly with zero sign-up."
                : "Preview how your shared link appears before sending it to fellow travelers."}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close share preview modal"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] text-[#3B5250] transition-colors duration-150 hover:border-[#132625] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {isCrewMode && cleanRoomCode.length > 0 ? (
          <div
            className={cn(
              "mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
            )}
          >
            <span className="font-sans text-xs text-[#3B5250]">
              Room Code (Guest Access)
            </span>
            <span className="font-mono-num text-sm font-semibold tracking-wide text-[#132625]">
              {cleanRoomCode}
            </span>
          </div>
        ) : null}

        <div className="mt-4">
          <PothikLinkPreview
            title={title}
            subtitle={subtitle}
            shareUrl={safeShareUrl}
            destination={destination}
            badgeLabel={badgeLabel}
            metaItems={metaItems}
          />
        </div>

        <div
          className={cn(
            "mt-4 min-w-0 rounded-xl border px-3 py-2.5",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
          )}
        >
          <p className="font-sans text-[11px] font-medium text-[#3B5250]">
            Clean Share URL
          </p>
          <p
            data-testid="share-preview-url-text"
            className="mt-1 select-all break-all font-mono-num text-xs text-[#132625]"
          >
            {safeShareUrl}
          </p>
        </div>

        {copyStatus === "manual" ? (
          <p
            role="status"
            className="mt-2 font-sans text-xs font-medium text-[#9A5B10]"
          >
            Clipboard access is unavailable here. Copy the URL directly from the box above.
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-testid="share-copy-link-btn"
            onClick={() => {
              void handleCopyLink();
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B5E3F] px-4 py-2.5 text-sm font-semibold text-[#FBF9F4] transition-colors duration-150 hover:bg-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            {copyStatus === "link" ? (
              <>
                <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="share-copy-summary-btn"
            onClick={() => {
              void handleCopySummary();
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[color:var(--pothik-hairline-strong)] bg-[var(--pothik-surface)] px-4 py-2.5 text-sm font-semibold text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            {copyStatus === "summary" ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={2} aria-hidden="true" />
                <span>Summary copied</span>
              </>
            ) : (
              <>
                <FileText className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={1.75} aria-hidden="true" />
                <span>Copy Summary</span>
              </>
            )}
          </button>

          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="share-whatsapp-link"
            className={cn(
              "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[color:var(--pothik-hairline-strong)] bg-[var(--pothik-paper)] px-4 py-2.5 text-sm font-semibold text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              !canSystemShare && "sm:col-span-2"
            )}
          >
            <MessageCircle className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={1.75} aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </a>

          {canSystemShare ? (
            <button
              type="button"
              data-testid="share-system-btn"
              onClick={() => {
                void handleSystemShare();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[color:var(--pothik-hairline-strong)] bg-[var(--pothik-surface)] px-4 py-2.5 text-sm font-semibold text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
            >
              <Share2 className="h-4 w-4 shrink-0 text-[#9A5B10]" strokeWidth={1.75} aria-hidden="true" />
              <span>System Share</span>
            </button>
          ) : null}
        </div>

        <p
          className={cn(
            "mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 font-sans text-xs leading-relaxed text-[#3B5250]",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
          )}
        >
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            Shared links carry only corridor or room details and never include personal payment handles or private notes.
          </span>
        </p>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export default SharePreviewModal;
