import {
  buildCrewRoutePath,
  buildPlanSearchParams,
  normalizeRoomCode,
  parsePlanSearchParams,
} from "@/utils/urlSync";

export const ALLOWED_DEEP_LINK_SCHEMES = ["pothik:", "https:", "http:"] as const;
export const ALLOWED_WEB_HOSTS = [
  "pothik-planner.vercel.app",
  "pothik.in",
  "www.pothik.in",
  "localhost",
  "127.0.0.1",
] as const;

const DEFAULT_WEB_ORIGIN = "https://pothik-planner.vercel.app";

const ALLOWED_SCHEME_SET: ReadonlySet<string> = new Set(ALLOWED_DEEP_LINK_SCHEMES);
const ALLOWED_HOST_SET: ReadonlySet<string> = new Set(ALLOWED_WEB_HOSTS);

// ADR-003: strip any forbidden payment/VPA query parameters before routing.
const FORBIDDEN_VPA_PARAM_RE =
  /^(vpa|upi_vpa|upi_id|payee_vpa|receiver_vpa|upi_uri|pa)$/i;

function decodeSegmentSafe(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function hasUnsafeRawPath(rawUrl: string): boolean {
  const schemeSepIdx = rawUrl.indexOf("://");
  const afterScheme =
    schemeSepIdx >= 0 ? rawUrl.slice(schemeSepIdx + 3) : rawUrl.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:/, "");
  const queryIdx = afterScheme.indexOf("?");
  const hashIdx = afterScheme.indexOf("#");
  let endIdx = afterScheme.length;
  if (queryIdx >= 0 && queryIdx < endIdx) {
    endIdx = queryIdx;
  }
  if (hashIdx >= 0 && hashIdx < endIdx) {
    endIdx = hashIdx;
  }
  const pathPart = afterScheme.slice(0, endIdx);
  if (pathPart.includes("\\")) {
    return true;
  }
  const parts = pathPart.split("/");
  for (const part of parts) {
    if (part.length === 0) {
      continue;
    }
    const decoded = decodeSegmentSafe(part);
    if (decoded === null || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      return true;
    }
  }
  return false;
}

function hasUnsafeDecodedSegment(segments: readonly string[]): boolean {
  for (const segment of segments) {
    const decoded = decodeSegmentSafe(segment);
    if (decoded === null || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      return true;
    }
  }
  return false;
}

function sanitizeDeepLinkParams(searchParams: URLSearchParams): URLSearchParams {
  const sanitized = new URLSearchParams();
  for (const [key, value] of searchParams.entries()) {
    if (FORBIDDEN_VPA_PARAM_RE.test(key)) {
      continue;
    }
    sanitized.append(key, value);
  }
  return sanitized;
}

export function parseDeepLinkToRoutePath(rawUrl: string): string | null {
  if (typeof rawUrl !== "string") {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || hasUnsafeRawPath(trimmed)) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return null;
  }

  const protocol = parsedUrl.protocol.toLowerCase();
  if (!ALLOWED_SCHEME_SET.has(protocol)) {
    return null;
  }

  if (parsedUrl.username.length > 0 || parsedUrl.password.length > 0) {
    return null;
  }

  let segments: string[];
  if (protocol === "pothik:") {
    const hostPart = parsedUrl.hostname.trim();
    const pathParts = parsedUrl.pathname
      .split("/")
      .filter((part) => part.length > 0);
    segments = hostPart.length > 0 ? [hostPart, ...pathParts] : pathParts;
  } else {
    const host = parsedUrl.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(host)) {
      return null;
    }
    segments = parsedUrl.pathname
      .split("/")
      .filter((part) => part.length > 0);
  }

  if (segments.length === 0 || hasUnsafeDecodedSegment(segments)) {
    return null;
  }

  const firstSegment = segments[0];
  if (firstSegment === undefined) {
    return null;
  }
  const decodedRoute = decodeSegmentSafe(firstSegment);
  if (decodedRoute === null) {
    return null;
  }
  const routeKey = decodedRoute.toLowerCase();
  const sanitizedParams = sanitizeDeepLinkParams(parsedUrl.searchParams);

  switch (routeKey) {
    case "plan": {
      if (segments.length !== 1) {
        return null;
      }
      const planParams = parsePlanSearchParams(sanitizedParams);
      const query = buildPlanSearchParams(planParams);
      return query.length > 0 ? `/plan?${query}` : "/plan";
    }

    case "crew": {
      if (segments.length === 1) {
        return "/crew";
      }
      if (segments.length === 2) {
        const rawCodeSegment = segments[1];
        if (rawCodeSegment === undefined) {
          return "/crew";
        }
        const decodedCode = decodeSegmentSafe(rawCodeSegment);
        if (decodedCode === null) {
          return null;
        }
        const normalizedCode = normalizeRoomCode(decodedCode);
        if (normalizedCode === null) {
          return "/crew";
        }
        return buildCrewRoutePath(normalizedCode, {
          guest: sanitizedParams.get("guest") === "1",
        });
      }
      return null;
    }

    case "live":
      return segments.length === 1 ? "/live" : null;

    case "permits":
      return segments.length === 1 ? "/permits" : null;

    case "vault":
      return segments.length === 1 ? "/vault" : null;

    default:
      return null;
  }
}

export function buildShareableDeepLink(
  routePath: string,
  origin?: string
): string {
  const fallbackOrigin =
    typeof window !== "undefined" ? window.location.origin : DEFAULT_WEB_ORIGIN;
  const cleanOrigin = (origin ?? fallbackOrigin).replace(/\/+$/, "");
  const normalizedInput = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const safePath =
    parseDeepLinkToRoutePath(`${DEFAULT_WEB_ORIGIN}${normalizedInput}`) ?? "/plan";
  return `${cleanOrigin}${safePath}`;
}
