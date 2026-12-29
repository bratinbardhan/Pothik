import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ROUTE_TITLES: Readonly<Record<string, string>> = {
  "/live": "Live Map",
  "/crew": "Crew Hub",
  "/permits": "Permit Desk",
  "/vault": "Offline Vault",
  "/about": "About Pothik",
  "/help": "Help & Permits",
  "/privacy": "Privacy Policy",
  "/terms": "Terms of Use",
  "/disclaimer": "Hill Safety",
  "/cookies": "Local Storage",
  "/status": "Service Status",
};

function resolveRouteTitle(pathname: string): string {
  const segment = pathname.toLowerCase().split("/")[1] ?? "";
  return ROUTE_TITLES[`/${segment}`] ?? "Trip Studio";
}

export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const routeTitle = resolveRouteTitle(pathname);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.title = `${routeTitle} — Pothik`;
    }
  }, [routeTitle]);

  return (
    <div
      data-testid="route-announcer"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {`Navigated to ${routeTitle}`}
    </div>
  );
}
