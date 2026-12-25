import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function resolveRouteTitle(pathname: string): string {
  if (pathname === "/live" || pathname.startsWith("/live/")) {
    return "Live Map";
  }
  if (pathname === "/crew" || pathname.startsWith("/crew/")) {
    return "Crew Hub";
  }
  if (pathname === "/permits" || pathname.startsWith("/permits/")) {
    return "Permit Desk";
  }
  if (pathname === "/vault" || pathname.startsWith("/vault/")) {
    return "Offline Vault";
  }
  return "Trip Studio";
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
