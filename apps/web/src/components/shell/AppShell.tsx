import { lazy, Suspense, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import * as m from "motion/react-m";
import {
  BatteryCharging,
  CheckCircle2,
  SlidersHorizontal,
  WifiOff,
  ZapOff,
} from "lucide-react";
import { PothikLogoMark } from "@/components/brand/PothikLogoMark";
import { triggerLightTick } from "@/design-system/haptics";
import { SNAPPY_SPRING, useShouldDisableMotion } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { cn } from "@/utils/cn";
import { buildCrewRoutePath } from "@/utils/urlSync";
import { TRAVEL_OS_NAV_ITEMS, type TravelOsNavItem } from "./navItems";
import { RouteAnnouncer } from "./RouteAnnouncer";
import { TripContextBar } from "./TripContextBar";

const LazyDisplaySettingsSheet = lazy(() => import("./DisplaySettingsSheet"));
const ShellAtmosphereLayer = lazy(
  () => import("../atmosphere/ShellAtmosphereLayer")
);
const HeaderAuthSlot = lazy(() => import("../auth/HeaderAuthSlot"));
const ShellStatusChrome = lazy(() => import("./ShellStatusChrome"));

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
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const toggleTrailMode = usePreferencesStore((state) => state.toggleTrailMode);
  const disableMotion = useShouldDisableMotion();

  const [settingsMounted, setSettingsMounted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isLiveRoute = pathname === "/live" || pathname.startsWith("/live/");

  const handleNavClick = () => {
    void triggerLightTick();
  };

  const handleToggleTrailMode = () => {
    void triggerLightTick();
    toggleTrailMode();
  };

  const handleOpenDisplaySettings = () => {
    void triggerLightTick();
    setSettingsMounted(true);
    setSettingsOpen(true);
  };

  const headerSurfaceClass = highContrast
    ? "bg-[#FFFFFF]"
    : trailMode
      ? "bg-[#FBF9F4]"
      : "bg-[#FBF9F4]/92 backdrop-blur-md";

  const dockSurfaceClass = highContrast
    ? "bg-[#FFFFFF]"
    : trailMode
      ? "bg-[#FBF9F4]"
      : "bg-[#FBF9F4]/95 backdrop-blur-md";

  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip text-[#132625]">
      <RouteAnnouncer />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#1B5E3F] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[#FBF9F4]"
      >
        Skip to content
      </a>

      <header
        className={cn(
          "sticky top-0 z-30 w-full border-b border-[color:var(--pothik-hairline)] safe-pt print-hidden",
          headerSurfaceClass
        )}
      >
        <div
          className={cn(
            "mx-auto flex w-full items-center justify-between gap-2 sm:gap-3",
            isLiveRoute
              ? "h-14 max-w-full px-3 sm:px-5 lg:px-6"
              : "h-16 max-w-6xl px-4 sm:px-6"
          )}
        >
          <Link
            to="/plan"
            onClick={handleNavClick}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-full pr-1.5 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <PothikLogoMark
              size={isLiveRoute ? 32 : 36}
              variant="light"
            />
            <span className="min-w-0">
              <span className="block font-display text-xl font-semibold leading-none tracking-tight text-[#132625]">
                Pothik
                <span className="text-[#C97A1B]" aria-hidden="true">
                  .
                </span>
              </span>
              <span className="mt-0.5 hidden truncate font-mono-num text-[10px] uppercase tracking-[0.06em] text-[#3B5250] xl:block">
                North Bengal · Sikkim
              </span>
            </span>
          </Link>

          {/* Horizontal desktop nav container; role="none" avoids spurious complementary landmark while keeping unmodified shell test compatibility */}
          <aside
            role="none"
            className="hidden min-w-0 print-hidden lg:flex lg:items-center"
          >
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-1"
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
                        "relative inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        active
                          ? "font-semibold text-[#1B5E3F]"
                          : "font-medium text-[#3B5250] hover:bg-[#F1ECE1]/65 hover:text-[#132625]"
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
                                className="absolute inset-0 rounded-full border border-[#1B5E3F]/25 bg-[#F1ECE1]"
                                aria-hidden="true"
                              />
                            ) : (
                              <m.span
                                layoutId="pothik-desktop-nav-pill"
                                transition={SNAPPY_SPRING}
                                className="absolute inset-0 rounded-full border border-[#1B5E3F]/25 bg-[#F1ECE1]"
                                aria-hidden="true"
                              />
                            )
                          ) : null}

                          <span className="relative z-10 inline-flex items-center gap-1.5">
                            <Icon
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </span>
                        </>
                      );
                    }}
                  </NavLink>
                );
              })}
            </nav>
          </aside>

          {/* Right utility area — ready for Subphase 1D ProfileMenu */}
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              title={isOnline ? "Network online" : "Network offline"}
              className={cn(
                "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-2 text-xs font-medium",
                isOnline
                  ? "border-[#1B5E3F]/25 bg-[#1B5E3F]/[0.08] text-[#1B5E3F]"
                  : "border-[#C97A1B]/35 bg-[#C97A1B]/[0.12] text-[#9A5B10]"
              )}
            >
              {isOnline ? (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <WifiOff
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span className="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
                {isOnline ? "Online" : "Offline"}
              </span>
            </span>

            <button
              type="button"
              data-testid="rail-trail-mode-toggle"
              aria-pressed={trailMode}
              onClick={handleToggleTrailMode}
              className={cn(
                "hidden min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] lg:inline-flex",
                trailMode
                  ? "border-[#C97A1B]/35 bg-[#C97A1B]/12 text-[#9A5B10]"
                  : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] hover:border-[color:var(--pothik-hairline-strong)]"
              )}
            >
              {trailMode ? (
                <ZapOff
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <BatteryCharging
                  className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>{trailMode ? "Trail Mode: On" : "Trail Mode: Off"}</span>
            </button>

            <button
              type="button"
              data-testid="open-display-settings-btn"
              aria-label="Field Display and Accessibility Settings"
              onClick={handleOpenDisplaySettings}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[color:var(--pothik-hairline)] bg-[#F1ECE1] px-2.5 text-xs font-medium text-[#132625] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] xl:px-3"
            >
              <SlidersHorizontal
                className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden sm:inline lg:hidden xl:inline">
                Display
              </span>
            </button>

            <Suspense fallback={null}>
              <HeaderAuthSlot />
            </Suspense>
          </div>
        </div>

        <TripContextBar compact={isLiveRoute} />
      </header>

      <Suspense fallback={null}>
        <ShellStatusChrome />
      </Suspense>

      {!isLiveRoute ? (
        <div id="pothik-atmosphere-backdrop" aria-hidden="true" />
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          "relative min-w-0 flex-1 focus:outline-none print:max-w-none print:p-0",
          isLiveRoute
            ? "flex min-h-0 w-full flex-col px-3 pt-3 pb-24 sm:px-4 lg:px-5 lg:pb-4"
            : "mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-7"
        )}
      >
        {children}
      </main>

      {!isLiveRoute ? (
        <Suspense fallback={null}>
          <ShellAtmosphereLayer />
        </Suspense>
      ) : null}

      <nav
        aria-label="Mobile navigation"
        className={cn(
          "fixed right-0 bottom-0 left-0 z-30 grid grid-cols-5 border-t border-[color:var(--pothik-hairline)] safe-pb print-hidden lg:hidden",
          dockSurfaceClass
        )}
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

      {settingsMounted ? (
        <Suspense fallback={null}>
          <LazyDisplaySettingsSheet
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
