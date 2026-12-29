import { lazy, Suspense, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence } from "motion/react";
import { AppShell } from "@/components/shell/AppShell";
import { FeatureErrorBoundary } from "@/design-system/FeatureErrorBoundary";
import { PageTransition } from "@/design-system/motion";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";

const TripStudioRoute = lazy(() => import("./TripStudioRoute"));
const LiveCockpitRoute = lazy(() => import("./LiveCockpitRoute"));
const CrewHubRoute = lazy(() => import("./CrewHubRoute"));
const PermitDeskRoute = lazy(() => import("./PermitDeskRoute"));
const OfflineVaultRoute = lazy(() => import("./OfflineVaultRoute"));
const InfoPagesRoute = lazy(() => import("./InfoPagesRoute"));

const INFO_ROUTE_PATHS = [
  "/about",
  "/help",
  "/privacy",
  "/terms",
  "/disclaimer",
  "/cookies",
  "/status",
] as const;

function RouteLoadingFallback() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <ShimmerSkeleton label="Loading section" variant="card" />
    </div>
  );
}

export function AppRouter() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);

  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    usePreferencesStore.getState().hydratePreferencesFromStorage();

    if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
      useConnectivityStore.getState().setOnline(navigator.onLine);
    }

    const handleOnline = () => {
      useConnectivityStore.getState().setOnline(true);
    };
    const handleOffline = () => {
      useConnectivityStore.getState().setOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let cancelled = false;
    let stopSync: (() => void) | null = null;
    let stopNativeBridge: (() => void) | null = null;
    void import("@/sync/syncEngine")
      .then((mod) => {
        if (!cancelled) {
          stopSync = mod.startSyncLifecycle();
        }
      })
      .catch(() => {});
    void import("@/native/nativeBridge")
      .then((mod) => {
        if (!cancelled) {
          stopNativeBridge = mod.initNativeBridge({
            onNavigate: (path) => {
              navigateRef.current(path);
            },
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      stopSync?.();
      stopNativeBridge?.();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <AppShell>
      <AnimatePresence mode="wait" initial={false}>
        <Routes key={location.pathname} location={location}>
          <Route path="/" element={<Navigate replace to="/plan" />} />
          <Route
            path="/plan"
            element={
              <FeatureErrorBoundary featureName="Trip Studio">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <TripStudioRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          <Route
            path="/live"
            element={
              <FeatureErrorBoundary fallbackMode="map" featureName="Live Map">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <LiveCockpitRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          <Route
            path="/crew"
            element={
              <FeatureErrorBoundary fallbackMode="storage" featureName="Crew Hub">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <CrewHubRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          <Route
            path="/crew/:roomCode"
            element={
              <FeatureErrorBoundary fallbackMode="storage" featureName="Crew Hub">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <CrewHubRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          <Route
            path="/permits"
            element={
              <FeatureErrorBoundary featureName="Permit Desk">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <PermitDeskRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          <Route
            path="/vault"
            element={
              <FeatureErrorBoundary fallbackMode="storage" featureName="Offline Vault">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <OfflineVaultRoute />
                  </PageTransition>
                </Suspense>
              </FeatureErrorBoundary>
            }
          />
          {INFO_ROUTE_PATHS.map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <Suspense fallback={<RouteLoadingFallback />}>
                  <PageTransition>
                    <InfoPagesRoute />
                  </PageTransition>
                </Suspense>
              }
            />
          ))}
          <Route path="*" element={<Navigate replace to="/plan" />} />
        </Routes>
      </AnimatePresence>
    </AppShell>
  );
}
