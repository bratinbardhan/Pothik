import type {
  AmsAssessmentRequest,
  AmsAssessmentResponse,
  BudgetOptionsRequest,
  BudgetOptionsResponse,
  DossierExportRequest,
  FairMeetupRequest,
  FairMeetupResponse,
  FareBenchmarkRequest,
  FareBenchmarkResponse,
  FareRouteCatalogResponse,
  GeocodeSearchResponse,
  HealthResponse,
  HotPicksResponse,
  ItineraryDetailsRequest,
  ItineraryDetailsResponse,
  PermitEvaluationRequest,
  PermitEvaluationResponse,
  PermitZoneCatalogResponse,
  ProactiveCheckRequest,
  ProactiveCheckResponse,
  RoomCreateRequest,
  RoomJoinRequest,
  RoomSyncOpsRequest,
  RoomSyncOpsResponse,
  RoutePlanRequest,
  RoutePlanResponse,
  RouteReplanRequest,
  RouteReplanResponse,
  TripRoomSnapshot,
  VibePlanRequest,
  VibePlanResponse,
} from "./types";

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 8000;

export type ApiErrorCode =
  | "OFFLINE"
  | "TIMEOUT"
  | "ABORTED"
  | "RATE_LIMITED"
  | "CLIENT_ERROR"
  | "SERVER_ERROR"
  | "PARSE_ERROR";

export interface ApiClientErrorOptions {
  code: ApiErrorCode;
  status?: number | null;
  isOffline: boolean;
  retryAfterSec?: number | null;
  requestId?: string | null;
  userMessage: string;
  detail?: unknown;
  cause?: unknown;
}

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;
  readonly isOffline: boolean;
  readonly retryAfterSec: number | null;
  readonly requestId: string | null;
  readonly userMessage: string;
  readonly detail?: unknown;

  constructor(options: ApiClientErrorOptions) {
    super(options.userMessage, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status ?? null;
    this.isOffline = options.isOffline;
    this.retryAfterSec = options.retryAfterSec ?? null;
    this.requestId = options.requestId ?? null;
    this.userMessage = options.userMessage;
    this.detail = options.detail;
  }
}

export function isApiClientError(err: unknown): err is ApiClientError {
  return err instanceof ApiClientError;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface BlobResponse {
  blob: Blob;
  filename: string | null;
  requestId: string | null;
}

export interface HotPicksParams {
  origin?: string;
  lat?: number;
  lng?: number;
}

export interface GeoSearchParams {
  q: string;
  limit?: number;
  lat?: number;
  lng?: number;
}

function stripTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function readEnvValue(key: "VITE_API_BASE_URL" | "VITE_WS_BASE_URL"): string | undefined {
  if (typeof import.meta === "undefined" || typeof import.meta.env === "undefined") {
    return undefined;
  }
  const value = import.meta.env[key];
  return typeof value === "string" ? value : undefined;
}

export function getApiBaseUrl(): string {
  const configured = readEnvValue("VITE_API_BASE_URL");
  if (configured && configured.trim().length > 0) {
    return stripTrailingSlashes(configured);
  }
  return DEFAULT_API_BASE_URL;
}

export function getWsBaseUrl(apiBaseOverride?: string): string {
  if (apiBaseOverride === undefined) {
    const configuredWs = readEnvValue("VITE_WS_BASE_URL");
    if (configuredWs && configuredWs.trim().length > 0) {
      return stripTrailingSlashes(configuredWs);
    }
  }
  const base = stripTrailingSlashes(apiBaseOverride ?? getApiBaseUrl());
  if (base.startsWith("https://")) {
    return `wss://${base.slice("https://".length)}`;
  }
  if (base.startsWith("http://")) {
    return `ws://${base.slice("http://".length)}`;
  }
  return base;
}

function buildRequestUrl(baseUrl: string, path: string): string {
  const cleanBase = stripTrailingSlashes(baseUrl);
  if (path.length === 0) {
    return cleanBase;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${normalizedPath}`;
}

function buildQuerySuffix(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      continue;
    }
    const text = String(value).trim();
    if (text.length > 0) {
      search.set(key, text);
    }
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

function parseRetryAfterHeader(headerValue: string | null): number | null {
  if (!headerValue) {
    return null;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
  }
  const targetMs = Date.parse(trimmed);
  if (Number.isFinite(targetMs)) {
    return Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
  }
  return null;
}

function sanitizeFilename(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/[/\\]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

function parseContentDispositionFilename(headerValue: string | null): string | null {
  if (!headerValue) {
    return null;
  }
  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(headerValue);
  if (utf8Match && utf8Match[1] !== undefined) {
    try {
      return sanitizeFilename(decodeURIComponent(utf8Match[1]));
    } catch {
      return sanitizeFilename(utf8Match[1]);
    }
  }
  const quotedMatch = /filename\s*=\s*"([^"]+)"/i.exec(headerValue);
  if (quotedMatch && quotedMatch[1] !== undefined) {
    return sanitizeFilename(quotedMatch[1]);
  }
  const plainMatch = /filename\s*=\s*([^;\s]+)/i.exec(headerValue);
  if (plainMatch && plainMatch[1] !== undefined) {
    return sanitizeFilename(plainMatch[1]);
  }
  return null;
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const target = name.toLowerCase();
  return Object.keys(headers).some((key) => key.toLowerCase() === target);
}

async function readErrorDetail(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  try {
    if (contentType.toLowerCase().includes("application/json")) {
      const jsonBody: unknown = await response.json();
      if (
        jsonBody !== null &&
        typeof jsonBody === "object" &&
        "detail" in jsonBody
      ) {
        return (jsonBody as { detail?: unknown }).detail;
      }
      return jsonBody;
    }
    const text = await response.text();
    const trimmed = text.trim();
    return trimmed.length > 0 ? trimmed.slice(0, 240) : undefined;
  } catch {
    return undefined;
  }
}

async function buildHttpError(response: Response): Promise<ApiClientError> {
  const status = response.status;
  const requestId = response.headers.get("x-request-id");
  const detail = await readErrorDetail(response);

  if (status === 429) {
    return new ApiClientError({
      code: "RATE_LIMITED",
      status,
      isOffline: false,
      retryAfterSec: parseRetryAfterHeader(response.headers.get("retry-after")),
      requestId,
      userMessage: "Too many requests right now. Please pause briefly and try again.",
      detail,
    });
  }

  if (status >= 400 && status < 500) {
    return new ApiClientError({
      code: "CLIENT_ERROR",
      status,
      isOffline: false,
      requestId,
      userMessage:
        status === 404
          ? "The requested trip item could not be found."
          : "Please review your trip details and try again.",
      detail,
    });
  }

  return new ApiClientError({
    code: "SERVER_ERROR",
    status,
    isOffline: false,
    requestId,
    userMessage: "The service is temporarily unavailable. Saved trip details remain available.",
    detail,
  });
}

async function executeFetch(
  path: string,
  options: ApiRequestOptions | undefined,
  defaultAccept: string
): Promise<Response> {
  const externalSignal = options?.signal;
  if (externalSignal?.aborted) {
    throw new ApiClientError({
      code: "ABORTED",
      isOffline: false,
      userMessage: "Request was cancelled.",
    });
  }

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new ApiClientError({
      code: "OFFLINE",
      isOffline: true,
      userMessage: "You appear to be offline. Saved trip details remain available.",
    });
  }

  const method = options?.method ?? "GET";
  const baseUrl = options?.baseUrl ?? getApiBaseUrl();
  const url = buildRequestUrl(baseUrl, path);
  const timeoutMs =
    typeof options?.timeoutMs === "number" &&
    Number.isFinite(options.timeoutMs) &&
    options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;

  const headers: Record<string, string> = { ...(options?.headers ?? {}) };
  if (!hasHeader(headers, "Accept")) {
    headers["Accept"] = defaultAccept;
  }

  let body: BodyInit | undefined;
  if (options?.body !== undefined && method !== "GET") {
    body = JSON.stringify(options.body);
    if (!hasHeader(headers, "Content-Type")) {
      headers["Content-Type"] = "application/json";
    }
  }

  const controller = new AbortController();
  let didTimeout = false;
  let didCallerAbort = false;

  const onExternalAbort = (): void => {
    didCallerAbort = true;
    controller.abort();
  };

  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = globalThis.setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
  } catch (err) {
    if (didCallerAbort) {
      throw new ApiClientError({
        code: "ABORTED",
        isOffline: false,
        userMessage: "Request was cancelled.",
        cause: err,
      });
    }
    if (didTimeout) {
      throw new ApiClientError({
        code: "TIMEOUT",
        isOffline: true,
        userMessage:
          "Connection timed out on the hill network. Try again when signal improves.",
        cause: err,
      });
    }
    throw new ApiClientError({
      code: "OFFLINE",
      isOffline: true,
      userMessage: "You appear to be offline. Saved trip details remain available.",
      cause: err,
    });
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }

  if (!response.ok) {
    throw await buildHttpError(response);
  }

  return response;
}

export async function requestJson<T>(
  path: string,
  options?: ApiRequestOptions
): Promise<T> {
  const response = await executeFetch(path, options, "application/json");
  const requestId = response.headers.get("x-request-id");

  if (response.status === 204) {
    return undefined as T;
  }

  let rawText: string;
  try {
    rawText = await response.text();
  } catch (err) {
    throw new ApiClientError({
      code: "PARSE_ERROR",
      status: response.status,
      isOffline: false,
      requestId,
      userMessage: "Received an unreadable response. Please try again.",
      cause: err,
    });
  }

  if (rawText.trim().length === 0) {
    return undefined as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch (err) {
    throw new ApiClientError({
      code: "PARSE_ERROR",
      status: response.status,
      isOffline: false,
      requestId,
      userMessage: "Received an unreadable response. Please try again.",
      cause: err,
    });
  }
}

export async function requestBlob(
  path: string,
  options?: ApiRequestOptions
): Promise<BlobResponse> {
  const response = await executeFetch(
    path,
    options,
    "application/pdf, application/octet-stream, */*"
  );
  const requestId = response.headers.get("x-request-id");
  const filename = parseContentDispositionFilename(
    response.headers.get("content-disposition")
  );

  try {
    const blob = await response.blob();
    return { blob, filename, requestId };
  } catch (err) {
    throw new ApiClientError({
      code: "PARSE_ERROR",
      status: response.status,
      isOffline: false,
      requestId,
      userMessage: "Unable to read the downloaded document. Please try again.",
      cause: err,
    });
  }
}

function encodeRoomSegment(roomCode: string): string {
  return encodeURIComponent(roomCode.trim().toUpperCase());
}

export const pothikApi = {
  getHealth(options?: ApiRequestOptions): Promise<HealthResponse> {
    return requestJson<HealthResponse>("/api/health", {
      ...options,
      method: "GET",
    });
  },

  parseVibePlan(
    payload: VibePlanRequest,
    options?: ApiRequestOptions
  ): Promise<VibePlanResponse> {
    return requestJson<VibePlanResponse>("/api/plan/vibe", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getBudgetOptions(
    payload: BudgetOptionsRequest,
    options?: ApiRequestOptions
  ): Promise<BudgetOptionsResponse> {
    return requestJson<BudgetOptionsResponse>("/api/plan/budget-options", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getItineraryDetails(
    payload: ItineraryDetailsRequest,
    options?: ApiRequestOptions
  ): Promise<ItineraryDetailsResponse> {
    return requestJson<ItineraryDetailsResponse>("/api/itinerary/details", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  planRoutes(
    payload: RoutePlanRequest,
    options?: ApiRequestOptions
  ): Promise<RoutePlanResponse> {
    return requestJson<RoutePlanResponse>("/api/routes/plan", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  replanRoutes(
    payload: RouteReplanRequest,
    options?: ApiRequestOptions
  ): Promise<RouteReplanResponse> {
    return requestJson<RouteReplanResponse>("/api/routes/replan", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  checkProactiveDisruptions(
    payload: ProactiveCheckRequest,
    options?: ApiRequestOptions
  ): Promise<ProactiveCheckResponse> {
    return requestJson<ProactiveCheckResponse>("/api/routes/proactive-check", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getRoom(
    roomCode: string,
    options?: ApiRequestOptions
  ): Promise<TripRoomSnapshot> {
    return requestJson<TripRoomSnapshot>(
      `/api/rooms/${encodeRoomSegment(roomCode)}`,
      {
        ...options,
        method: "GET",
      }
    );
  },

  createRoom(
    payload: RoomCreateRequest,
    options?: ApiRequestOptions
  ): Promise<TripRoomSnapshot> {
    return requestJson<TripRoomSnapshot>("/api/rooms/create", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  joinRoom(
    roomCode: string,
    payload: RoomJoinRequest,
    options?: ApiRequestOptions
  ): Promise<TripRoomSnapshot> {
    return requestJson<TripRoomSnapshot>(
      `/api/rooms/${encodeRoomSegment(roomCode)}/join`,
      {
        ...options,
        method: "POST",
        body: payload,
      }
    );
  },

  syncRoomOps(
    roomCode: string,
    payload: RoomSyncOpsRequest,
    options?: ApiRequestOptions
  ): Promise<RoomSyncOpsResponse> {
    return requestJson<RoomSyncOpsResponse>(
      `/api/rooms/${encodeRoomSegment(roomCode)}/sync-ops`,
      {
        ...options,
        method: "POST",
        body: payload,
      }
    );
  },

  exportFieldDossier(
    payload: DossierExportRequest,
    options?: ApiRequestOptions
  ): Promise<BlobResponse> {
    return requestBlob("/api/dossier/export", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getHotPicks(
    params?: HotPicksParams,
    options?: ApiRequestOptions
  ): Promise<HotPicksResponse> {
    const query = buildQuerySuffix({
      origin: params?.origin,
      lat: params?.lat,
      lng: params?.lng,
    });
    return requestJson<HotPicksResponse>(`/api/trending-picks${query}`, {
      ...options,
      method: "GET",
    });
  },

  searchPlaces(
    params: GeoSearchParams,
    options?: ApiRequestOptions
  ): Promise<GeocodeSearchResponse> {
    const query = buildQuerySuffix({
      q: params.q,
      limit: params.limit,
      lat: params.lat,
      lng: params.lng,
    });
    return requestJson<GeocodeSearchResponse>(`/api/geo/search${query}`, {
      ...options,
      method: "GET",
    });
  },

  getFareRoutes(
    options?: ApiRequestOptions
  ): Promise<FareRouteCatalogResponse> {
    return requestJson<FareRouteCatalogResponse>(
      "/api/intelligence/fares/routes",
      {
        ...options,
        method: "GET",
      }
    );
  },

  getFareBenchmark(
    payload: FareBenchmarkRequest,
    options?: ApiRequestOptions
  ): Promise<FareBenchmarkResponse> {
    return requestJson<FareBenchmarkResponse>("/api/intelligence/fares", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getAmsAssessment(
    payload: AmsAssessmentRequest,
    options?: ApiRequestOptions
  ): Promise<AmsAssessmentResponse> {
    return requestJson<AmsAssessmentResponse>("/api/intelligence/ams", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  solveFairMeetup(
    payload: FairMeetupRequest,
    options?: ApiRequestOptions
  ): Promise<FairMeetupResponse> {
    return requestJson<FairMeetupResponse>("/api/meetup", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getPermitZones(
    options?: ApiRequestOptions
  ): Promise<PermitZoneCatalogResponse> {
    return requestJson<PermitZoneCatalogResponse>(
      "/api/intelligence/permits/zones",
      {
        ...options,
        method: "GET",
      }
    );
  },

  evaluatePermitRequirements(
    payload: PermitEvaluationRequest,
    options?: ApiRequestOptions
  ): Promise<PermitEvaluationResponse> {
    return requestJson<PermitEvaluationResponse>("/api/intelligence/permits", {
      ...options,
      method: "POST",
      body: payload,
    });
  },
} as const;
