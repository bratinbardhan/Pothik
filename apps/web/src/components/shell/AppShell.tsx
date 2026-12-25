import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import * as m from "motion/react-m";
import { BatteryCharging, ZapOff } from "lucide-react";
import { triggerLightTick } from "@/design-system/haptics";
import { SNAPPY_SPRING, useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { cn } from "@/utils/cn";
import { buildCrewRoutePath } from "@/utils/urlSync";
import { TRAVEL_OS_NAV_ITEMS, type TravelOsNavItem } from "./navItems";
import { RouteAnnouncer } from "./RouteAnnouncer";
import { TripContextBar } from "./TripContextBar";

export interface AppShellProps {
  children: ReactNode;
}

function resolveNavTarget(
  item: TravelOsNavItem,
  roomCode: string | null,
  isGuestMode: boolean
): string {
  if (item.id === "crew" && roomCode) {
    return buildCrewRoutePath(roomCode, { guest: isGuestMode });
  }
  return item.to;
}

function isNavItemActive(
  item: TravelOsNavItem,
  pathname: string,
  routerIsActive: boolean
): boolean {
  if (item.id === "crew") {
    return pathname === "/crew" || pathname.startsWith("/crew/");
  }
  return routerIsActive;
}

export function AppShell({ children }: AppShellProps) {
  const { pathname } = useLocation();
  const roomCode = useRoomStore((state) => state.roomCode);
  const isGuestMode = useRoomStore((state) => state.isGuestMode);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const toggleTrailMode = usePreferencesStore((state) => state.toggleTrailMode);
  const disableMotion = useShouldDisableMotion();

  const handleNavClick = () => {
    void triggerLightTick();
  };

  const handleToggleTrailMode = () => {
    void triggerLightTick();
    toggleTrailMode();
  };

  return (
    <div className="flex min-h-[100dvh] w-full overflow-x-clip bg-[#FBF9F4] text-[#132625]">
      <RouteAnnouncer />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#1B5E3F] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[#FBF9F4]"
      >
        Skip to content
      </a>

      <aside className="hidden print-hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#132625]/12 lg:bg-[#F1ECE1]">
        <div className="lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col">
          <div className="border-b border-[#132625]/12 px-5 py-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-2xl font-semibold tracking-tight text-[#132625]">
                Pothik
              </span>
              <StatusBadge tone="verified" mono size="sm">
                V3.0
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-[#3B5250]">
              North Bengal · Dooars · Sikkim
            </p>
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex-1 space-y-1 px-3 py-4"
          >
            {TRAVEL_OS_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const target = resolveNavTarget(item, roomCode, isGuestMode);

              return (
                <NavLink
                  key={item.id}
                  to={target}
                  end={item.id !== "crew"}
                  onClick={handleNavClick}
                  className={({ isActive }) => {
                    const active = isNavItemActive(item, pathname, isActive);
                    return cn(
                      "relative flex min-h-[48px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      active
                        ? "font-semibold text-[#1B5E3F]"
                        : "font-medium text-[#3B5250] hover:text-[#132625]"
                    );
                  }}
                >
                  {({ isActive }) => {
                    const active = isNavItemActive(item, pathname, isActive);
                    return (
                      <>
                        {active ? (
                          disableMotion ? (
                            <span
                              className="absolute inset-0 rounded-lg border border-[#1B5E3F]/25 bg-[#FBF9F4]"
                              aria-hidden="true"
                            />
                          ) : (
                            <m.span
                              layoutId="pothik-desktop-nav-pill"
                              transition={SNAPPY_SPRING}
                              className="absolute inset-0 rounded-lg border border-[#1B5E3F]/25 bg-[#FBF9F4]"
                              aria-hidden="true"
                            />
                          )
                        ) : null}

                        <span className="relative z-10 flex min-w-0 items-center gap-3">
                          <Icon
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate leading-tight">
                              {item.label}
                            </span>
                            <span className="block truncate text-[11px] font-normal text-[#3B5250]">
                              {item.subtitle}
                            </span>
                          </span>
                        </span>
                      </>
                    );
                  }}
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t border-[#132625]/12 p-3">
            <button
              type="button"
              data-testid="rail-trail-mode-toggle"
              aria-pressed={trailMode}
              onClick={handleToggleTrailMode}
              className={cn(
                "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                trailMode
                  ? "border-[#C97A1B]/35 bg-[#C97A1B]/12 text-[#9A5B10]"
                  : "border-[#132625]/12 bg-[#FBF9F4] text-[#132625] hover:border-[#132625]/25"
              )}
            >
              {trailMode ? (
                <ZapOff
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <BatteryCharging
                  className="h-4 w-4 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 flex-1 truncate">
                {trailMode ? "Trail Mode: On" : "Trail Mode: Off"}
              </span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TripContextBar />
        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-5 pb-24 focus:outline-none sm:px-6 lg:px-8 lg:pb-8 print:p-0"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-5 border-t border-[#132625]/12 bg-[#FBF9F4]/95 backdrop-blur-xs safe-pb print-hidden lg:hidden"
      >
        {TRAVEL_OS_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const target = resolveNavTarget(item, roomCode, isGuestMode);

          return (
            <NavLink
              key={item.id}
              to={target}
              end={item.id !== "crew"}
              onClick={handleNavClick}
              className={({ isActive }) => {
                const active = isNavItemActive(item, pathname, isActive);
                return cn(
                  "relative flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  active
                    ? "font-semibold text-[#1B5E3F]"
                    : "font-medium text-[#3B5250]"
                );
              }}
            >
              {({ isActive }) => {
                const active = isNavItemActive(item, pathname, isActive);
                return (
                  <>
                    {active ? (
                      disableMotion ? (
                        <span
                          className="absolute top-0 right-3 left-3 h-0.5 rounded-full bg-[#1B5E3F]"
                          aria-hidden="true"
                        />
                      ) : (
                        <m.span
                          layoutId="pothik-mobile-nav-pill"
                          transition={SNAPPY_SPRING}
                          className="absolute top-0 right-3 left-3 h-0.5 rounded-full bg-[#1B5E3F]"
                          aria-hidden="true"
                        />
                      )
                    ) : null}

                    <Icon
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="w-full truncate text-[11px] leading-tight">
                      {item.shortLabel}
                    </span>
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
