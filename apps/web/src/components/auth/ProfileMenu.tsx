import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  Compass,
  HardDriveDownload,
  Home,
  LogOut,
  Mail,
  Users,
} from "lucide-react";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import { logoutTrailPass, type AuthUser } from "./authClient";

export interface ProfileMenuProps {
  user: AuthUser;
  onSignedOut?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) {
    return "P";
  }
  const last = parts[parts.length - 1];
  if (parts.length === 1 || !last) {
    return first.slice(0, 2).toUpperCase();
  }
  const firstChar = first.charAt(0);
  const lastChar = last.charAt(0);
  return `${firstChar}${lastChar}`.toUpperCase();
}

export function ProfileMenu({ user, onSignedOut }: ProfileMenuProps) {
  const roomCode = useRoomStore((state) => state.roomCode);
  const travelers = useTripStore((state) => state.travelers);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);

  const [open, setOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleOutsideClick = (event: MouseEvent): void => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setOpen(false);
        setConfirmingLogout(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmingLogout(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const firstName = user.name.trim().split(/\s+/)[0] || "Traveler";
  const initials = getInitials(user.name);

  const handleConfirmLogout = async (): Promise<void> => {
    setConfirmingLogout(false);
    setOpen(false);
    await logoutTrailPass();
    onSignedOut?.();
  };

  return (
    <div ref={menuRef} className="relative z-40">
      <button
        type="button"
        data-testid="profile-menu-trigger"
        aria-label={`Account menu for ${user.name}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setOpen((prev) => !prev);
          setConfirmingLogout(false);
        }}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-1.5 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] hover:bg-[#F1ECE1]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer md:px-2 lg:px-1.5 xl:px-2.5"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#132625] text-[11px] font-bold text-[#C97A1B]">
          {initials}
        </span>
        <span className="hidden max-w-[92px] truncate md:inline lg:hidden xl:inline">
          {firstName}
        </span>
        <ChevronDown
          className={cn(
            "hidden h-3.5 w-3.5 shrink-0 text-[#3B5250] transition-transform duration-150 md:block lg:hidden xl:block",
            open && "rotate-180 text-[#9A5B10]"
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Traveler profile"
          data-testid="profile-menu-popover"
          className="pothik-card-floating absolute top-full right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625]"
        >
          <div className="h-[3px] w-full bg-[#1B5E3F]" aria-hidden="true" />

          <div className="flex items-start gap-2.5 border-b border-[color:var(--pothik-hairline)] bg-[#FBF9F4] px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#132625] text-xs font-bold text-[#C97A1B]">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-semibold text-[#132625]">
                {user.name}
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#3B5250]">
                <Mail className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{user.email}</span>
              </p>
              {user.home_city ? (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#1B5E3F]">
                  <Home className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">Home: {user.home_city}</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="divide-y divide-[color:var(--pothik-hairline)] px-4 py-1 text-xs">
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="inline-flex items-center gap-1.5 text-[#3B5250]">
                <Users className="h-3.5 w-3.5 text-[#9A5B10]" strokeWidth={1.75} aria-hidden="true" />
                Crew &amp; Group
              </span>
              <span className="font-mono-num font-semibold text-[#132625]">
                {roomCode || "Draft"} · {travelers} pax
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="text-[#3B5250]">Currency</span>
              <span className="font-mono-num font-semibold text-[#132625]">
                {displayCurrency}
              </span>
            </div>
          </div>

          <div className="border-t border-[color:var(--pothik-hairline)] bg-[#FBF9F4] p-2">
            <Link
              to="/plan"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirmingLogout(false);
              }}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
            >
              <Compass className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Trip Studio</span>
            </Link>
            <Link
              to="/vault"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirmingLogout(false);
              }}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
            >
              <HardDriveDownload className="h-4 w-4 shrink-0 text-[#1B5E3F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Offline Vault</span>
            </Link>
          </div>

          <div className="border-t border-[color:var(--pothik-hairline)] bg-[#F1ECE1] px-3 py-2.5">
            {!confirmingLogout ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => setConfirmingLogout(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#B83227]/30 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#B83227] transition-colors duration-150 hover:bg-[#B83227] hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-center text-xs font-medium text-[#132625]">
                  Sign out of your Trail Pass?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingLogout(false)}
                    className="min-h-[44px] rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] px-2 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:bg-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      void handleConfirmLogout();
                    }}
                    className="min-h-[44px] rounded-xl bg-[#B83227] px-2 text-xs font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227] cursor-pointer"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ProfileMenu;
