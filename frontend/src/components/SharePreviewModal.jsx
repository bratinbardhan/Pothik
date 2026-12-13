import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Compass,
  Copy,
  Globe,
  Link2,
  MapPin,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import HoloExpeditionCard from "./HoloExpeditionCard";

const PREVIEW_PLATFORMS = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "x", label: "X / Twitter" },
  { id: "social", label: "LinkedIn & Discord" },
];

function buildShareUrl({ destination, days, travelers, budgetCapInr, roomCode }) {
  const baseOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://pothik-planner.vercel.app";
  const params = new URLSearchParams();
  if (destination) params.set("dest", destination);
  if (days) params.set("days", String(days));
  if (travelers) params.set("pax", String(travelers));
  if (budgetCapInr && Number(budgetCapInr) > 0) {
    params.set("budget", String(Math.round(Number(budgetCapInr))));
  }
  if (roomCode && roomCode !== "LOCAL-DRAFT") {
    params.set("room", roomCode);
  }
  const qs = params.toString();
  return qs ? `${baseOrigin}/?${qs}` : `${baseOrigin}/`;
}

export default function SharePreviewModal({
  open = false,
  onClose,
  tripData = {},
}) {
  const prefs = usePreferences() || {};
  const formatMoney =
    prefs.formatMoney ||
    ((n) => `INR ${Math.round(Number(n) || 0).toLocaleString("en-IN")}`);
  const reduceMotion = Boolean(prefs.reduceMotion);

  const [platform, setPlatform] = useState("whatsapp");
  const [copiedMode, setCopiedMode] = useState("");

  const origin = tripData.origin || "Siliguri";
  const destination = tripData.destination || "Darjeeling";
  const region = tripData.region || "North Bengal & Eastern Himalayas";
  const days = Math.max(1, Number(tripData.days) || 3);
  const travelers = Math.max(1, Number(tripData.travelers) || 2);
  const roomCode = tripData.room_code || tripData.roomCode || "LOCAL-DRAFT";
  const budgetCapInr =
    tripData.budget_cap_per_person_inr || tripData.budgetCapPerPersonInr || null;
  const perPersonInr =
    tripData.budget_summary?.per_person_inr ||
    tripData.per_person_inr ||
    budgetCapInr ||
    5000;
  const tierLabel =
    tripData.matched_tier_label ||
    tripData.budget_summary?.tier_label ||
    "Smart Comfort";
  const routeName =
    tripData.route_name || `${origin} to ${destination} Hill Corridor`;

  const shareUrl = useMemo(
    () =>
      buildShareUrl({
        destination,
        days,
        travelers,
        budgetCapInr,
        roomCode,
      }),
    [destination, days, travelers, budgetCapInr, roomCode]
  );

  const shareHost = useMemo(() => {
    try {
      return new URL(shareUrl).host;
    } catch {
      return "pothik-planner.vercel.app";
    }
  }, [shareUrl]);

  const cardTitle = `${origin} to ${destination} (${days}D · ${travelers} Pax) | Pothik`;
  const cardDescription = `${tierLabel} plan around ${formatMoney(
    perPersonInr
  )}/person via ${routeName}. Real hill routes, strict budget cap & offline Trip Pass.`;

  const whatsappInviteText = [
    `Pothik Trip Plan: ${origin} -> ${destination}`,
    `${days} ${days === 1 ? "Day" : "Days"} | ${travelers} ${
      travelers === 1 ? "Traveler" : "Travelers"
    } | ~${formatMoney(perPersonInr)}/person (${tierLabel})`,
    roomCode && roomCode !== "LOCAL-DRAFT" ? `Shared Crew Room: ${roomCode}` : null,
    `Open live corridor & budget: ${shareUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!open) return undefined;
    function handleKey(e) {
      if (e.key === "Escape" && typeof onClose === "function") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  async function copyText(text, mode) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(""), 2200);
    } catch {
      setCopiedMode("");
    }
  }

  async function handleNativeShare() {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: cardTitle,
        text: whatsappInviteText,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pothik-share-preview-backdrop"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#132625]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pothik-share-modal-title"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="pothik-safe-bottom max-h-[90dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border border-[#132625]/15 bg-[#FBF9F4] p-5 text-[#132625] shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-6"
          >
            {/* Mobile Sheet Handle */}
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#132625]/20 sm:hidden"
            />

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#132625]/10 pb-3.5">
              <div className="min-w-0">
                <p className="pothik-eyebrow inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                  <span>Link Preview &amp; Crew Share</span>
                </p>
                <h2
                  id="pothik-share-modal-title"
                  className="font-display mt-1 text-2xl font-bold text-[#132625]"
                >
                  Preview how your Pothik link appears
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share preview modal"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#132625]/12 bg-[#FFFFFF] text-[#3B5250] transition-colors hover:border-[#C97A1B] hover:text-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 3D Holographic Expedition Pass Card (Harmonized Ivory Surface) */}
            <div className="mt-4">
              <HoloExpeditionCard
                surface="ivory"
                tone="pine-gold"
                maxTilt={4}
                className="p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#1B5E3F]">
                      <Compass className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                      <span>{region}</span>
                    </span>
                    <p className="font-display mt-1 text-xl font-bold leading-snug text-[#132625] sm:text-2xl">
                      {origin}{" "}
                      <span className="text-[#C97A1B]" aria-hidden="true">
                        &rarr;
                      </span>{" "}
                      {destination}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
                      {routeName}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-xl border border-[#132625]/12 bg-[#F1ECE1]/70 px-3.5 py-2 text-end">
                    <span className="font-mono-num block text-[10px] font-semibold uppercase tracking-wider text-[#1B5E3F]">
                      {tierLabel}
                    </span>
                    <span className="font-mono-num mt-0.5 block text-base font-bold text-[#132625]">
                      {formatMoney(perPersonInr)}
                      <span className="text-[11px] font-medium text-[#3B5250]">
                        /pax
                      </span>
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#132625]/10 pt-3 font-mono-num text-[11px] text-[#3B5250]">
                  <span className="rounded-full border border-[#132625]/12 bg-[#FBF9F4] px-2.5 py-0.5 font-medium text-[#132625]">
                    {days} {days === 1 ? "Day" : "Days"}
                  </span>
                  <span className="rounded-full border border-[#132625]/12 bg-[#FBF9F4] px-2.5 py-0.5 font-medium text-[#132625]">
                    {travelers} {travelers === 1 ? "Traveler" : "Travelers"}
                  </span>
                  {roomCode && roomCode !== "LOCAL-DRAFT" && (
                    <span className="rounded-full border border-[#C97A1B]/50 bg-[#F1ECE1] px-2.5 py-0.5 font-semibold text-[#132625]">
                      Room: {roomCode}
                    </span>
                  )}
                </div>
              </HoloExpeditionCard>
            </div>

            {/* Live Messaging & Social Link Preview Mockup */}
            <div className="mt-5 rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/55 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
                  Social Link Preview Card (1200 x 630 OG)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PREVIEW_PLATFORMS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={platform === p.id}
                      onClick={() => setPlatform(p.id)}
                      className={`min-h-[38px] rounded-full border px-3 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] sm:min-h-[34px] ${
                        platform === p.id
                          ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                          : "border-[#132625]/12 bg-[#FFFFFF] text-[#3B5250] hover:border-[#C97A1B] hover:text-[#132625]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rendered Platform Preview Frame */}
              <div className="mt-3.5 overflow-hidden rounded-2xl border border-[#132625]/12 bg-[#FFFFFF]">
                <div className="relative aspect-[1200/630] w-full overflow-hidden bg-[#F1ECE1]">
                  <img
                    src="/og-preview.png?v=3"
                    alt="Pothik social share link preview banner"
                    width={1200}
                    height={630}
                    className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-black/10"
                  />
                  {platform === "x" && (
                    <span className="font-mono-num absolute bottom-2.5 left-2.5 rounded-md bg-[#132625]/90 px-2 py-0.5 text-[10px] font-medium text-[#FBF9F4]">
                      {shareHost}
                    </span>
                  )}
                </div>

                <div
                  className={`p-3.5 ${
                    platform === "whatsapp"
                      ? "border-s-2 border-s-[#1B5E3F] bg-[#FBF9F4]"
                      : "bg-[#FFFFFF]"
                  }`}
                >
                  <p className="font-mono-num flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#3B5250]">
                    <Globe className="h-3 w-3 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                    <span>{shareHost}</span>
                  </p>
                  <p className="font-display mt-1 text-base font-bold leading-snug text-[#132625]">
                    {cardTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
                    {cardDescription}
                  </p>
                </div>
              </div>
            </div>

            {/* Shareable URL Bar & One-Tap Actions */}
            <div className="mt-4 min-w-0 rounded-xl border border-[#132625]/10 bg-[#FFFFFF] px-3.5 py-2.5">
              <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#3B5250]">
                Direct Shareable Trip URL
              </p>
              <p className="font-mono-num mt-0.5 truncate text-xs font-medium text-[#132625]">
                {shareUrl}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => copyText(shareUrl, "link")}
                className="pothik-tactile-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#1B5E3F] px-4 text-xs font-bold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F4]"
              >
                {copiedMode === "link" ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Copy Trip Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => copyText(whatsappInviteText, "invite")}
                className="pothik-tactile-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                {copiedMode === "invite" ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                    <span>Invite Copied</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                    <span>Copy Crew Invite</span>
                  </>
                )}
              </button>

              {canNativeShare ? (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="pothik-tactile-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#C97A1B]/55 bg-[#F1ECE1] px-4 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#132625] hover:text-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
                >
                  <Share2 className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                  <span>Share via Device</span>
                </button>
              ) : (
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(whatsappInviteText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pothik-tactile-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#C97A1B]/55 bg-[#F1ECE1] px-4 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#132625] hover:text-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                  <span>Open in WhatsApp</span>
                </a>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
