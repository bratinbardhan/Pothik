import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  MapPin,
  Users,
  Globe,
  Eye,
  LogOut,
  Mail,
  Home,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

function getInitials(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ProfileMenu({
  user,
  liveLocation = null,
  activeRoomCode = "LOCAL-DRAFT",
  travelers = 2,
  onOpenAccessibility,
  onGoToCrew,
  onLogout,
}) {
  const { currencyMeta } = usePreferences();
  const [open, setOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
        setConfirmingLogout(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmingLogout(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  if (!user) return null;

  const firstName = String(user.name || "Traveler").trim().split(/\s+/)[0];
  const initials = getInitials(user.name);

  function handleConfirmLogout() {
    setConfirmingLogout(false);
    setOpen(false);
    onLogout?.();
  }

  return (
    <div ref={menuRef} className="relative z-40">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setConfirmingLogout(false);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-2 rounded-full border border-[#2A4356]/15 bg-white py-1 pl-1.5 pr-3 text-xs font-bold text-[#2A4356] shadow-sm transition hover:border-[#D48822]/60 hover:bg-[#FDFBF7]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2A4356] text-[11px] font-bold text-[#D48822]">
          {initials}
        </span>
        <span className="max-w-[100px] truncate">{firstName}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#2A4356]/60 transition-transform duration-200 ${
            open ? "rotate-180 text-[#D48822]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Traveler Profile"
          className="pothik-modal-enter absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_22px_50px_rgba(24,38,50,0.22)]"
        >
          <div className="h-1 w-full bg-[#2A4356]" aria-hidden="true" />

          {/* Identity Header */}
          <div className="flex items-start gap-3 border-b border-[#2A4356]/10 bg-white px-5 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2A4356] text-sm font-bold text-[#D48822]">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display truncate text-base font-bold text-[#2A4356]">
                {user.name}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#2A4356]/65">
                <Mail className="h-3 w-3 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
              {user.home_city && (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#2E6F40]">
                  <Home className="h-3 w-3 shrink-0" />
                  <span>Home: {user.home_city}</span>
                </p>
              )}
            </div>
          </div>

          {/* Live Session Summary */}
          <div className="divide-y divide-[#2A4356]/10 px-5 py-2 text-xs">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#2A4356]/65">
                <MapPin className="h-3.5 w-3.5 text-[#2E6F40]" />
                Current Area
              </span>
              <span className="max-w-[155px] truncate font-semibold text-[#2A4356]">
                {liveLocation?.label || user.home_city || "Siliguri"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#2A4356]/65">
                <Users className="h-3.5 w-3.5 text-[#D48822]" />
                Trip Room &amp; Group
              </span>
              <span className="font-semibold text-[#2A4356]">
                {activeRoomCode} · {travelers} pax
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-[#2A4356]/65">
                <Globe className="h-3.5 w-3.5 text-[#2A4356]/70" />
                Display Currency
              </span>
              <span className="font-semibold text-[#2A4356]">{currencyMeta?.label || "INR (₹)"}</span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2 border-t border-[#2A4356]/10 bg-white/70 px-5 py-3">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onGoToCrew?.();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2A4356]/15 bg-white px-3 py-2 text-xs font-semibold text-[#2A4356] transition hover:border-[#D48822]"
            >
              <Users className="h-3.5 w-3.5 text-[#D48822]" />
              Crew Room
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAccessibility?.();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2A4356]/15 bg-white px-3 py-2 text-xs font-semibold text-[#2A4356] transition hover:border-[#D48822]"
            >
              <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
              Accessibility
            </button>
          </div>

          {/* In-Card One-Time Sign Out Confirmation */}
          <div className="border-t border-[#2A4356]/10 bg-[#FAF6EE] px-5 py-3.5">
            {!confirmingLogout ? (
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C0392B]/25 bg-white px-3.5 py-2 text-xs font-bold text-[#C0392B] transition hover:bg-[#C0392B] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-center text-xs font-semibold text-[#2A4356]">
                  Sign out of your Pothik account?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingLogout(false)}
                    className="rounded-xl border border-[#2A4356]/20 bg-white px-3 py-2 text-xs font-semibold text-[#2A4356] transition hover:bg-[#F4EFE4]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    className="rounded-xl bg-[#C0392B] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#a33024]"
                  >
                    Confirm Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
