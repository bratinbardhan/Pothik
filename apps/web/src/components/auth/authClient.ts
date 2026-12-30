import { useSyncExternalStore } from "react";
import { isApiClientError, requestJson } from "@/api/client";

export const AUTH_SESSION_STORAGE_KEY = "pothik_v3_auth_session";
const AUTH_TIMEOUT_MS = 6000;
const OFFLINE_MESSAGE =
  "You are offline. You can keep planning and using rooms as a guest.";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  home_city: string;
  created_at: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface AuthMeResponse {
  user: AuthUser;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  home_city?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

type SessionListener = () => void;

const listeners = new Set<SessionListener>();
let initialized = false;
let currentSession: AuthSession | null = null;
let validationInFlight = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function isValidAuthUser(value: unknown): value is AuthUser {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.id === "number" &&
    Number.isFinite(value.id) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    typeof value.email === "string" &&
    value.email.trim().length > 0 &&
    typeof value.home_city === "string" &&
    typeof value.created_at === "string"
  );
}

function sanitizeAuthUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    name: user.name.trim(),
    email: user.email.trim().toLowerCase(),
    home_city: user.home_city.trim() || "Siliguri",
    created_at: user.created_at,
  };
}

function isValidAuthSession(value: unknown): value is AuthSession {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.token === "string" &&
    value.token.trim().length > 0 &&
    isValidAuthUser(value.user)
  );
}

function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidAuthSession(parsed)) {
      return null;
    }
    return {
      token: parsed.token.trim(),
      user: sanitizeAuthUser(parsed.user),
    };
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (session === null) {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return;
    }
    const minimal: AuthSession = {
      token: session.token.trim(),
      user: sanitizeAuthUser(session.user),
    };
    window.localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify(minimal)
    );
  } catch {
    // Ignore storage restrictions in private browsing or constrained WebViews.
  }
}

function ensureInitialized(): void {
  if (initialized) {
    return;
  }
  initialized = true;
  currentSession = readStoredSession();
}

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function setSession(next: AuthSession | null): void {
  initialized = true;
  currentSession = next;
  writeStoredSession(next);
  emitChange();
}

function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.onLine !== "boolean") {
    return true;
  }
  return navigator.onLine;
}

function extractReadableError(err: unknown, fallback: string): string {
  if (isApiClientError(err)) {
    if (err.isOffline || err.code === "OFFLINE" || err.code === "TIMEOUT") {
      return OFFLINE_MESSAGE;
    }
    if (typeof err.detail === "string" && err.detail.trim().length > 0) {
      return err.detail.trim();
    }
    if (err.userMessage.trim().length > 0) {
      return err.userMessage.trim();
    }
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message.trim();
  }
  return fallback;
}

export function getAuthSessionSnapshot(): AuthSession | null {
  ensureInitialized();
  return currentSession;
}

export function subscribeAuthSession(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAuthSession(): AuthSession | null {
  return useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionSnapshot,
    () => null
  );
}

export async function signupWithTrailPass(
  payload: SignupPayload
): Promise<AuthSession> {
  if (!isBrowserOnline()) {
    throw new Error(OFFLINE_MESSAGE);
  }
  try {
    const data = await requestJson<AuthResponse>("/api/auth/signup", {
      method: "POST",
      timeoutMs: AUTH_TIMEOUT_MS,
      body: {
        name: payload.name.trim(),
        email: payload.email.trim(),
        password: payload.password,
        home_city: payload.home_city?.trim() || "Siliguri",
      },
    });
    if (!isValidAuthSession(data)) {
      throw new Error("Could not complete account setup. Please try again.");
    }
    const clean: AuthSession = {
      token: data.token.trim(),
      user: sanitizeAuthUser(data.user),
    };
    setSession(clean);
    return clean;
  } catch (err) {
    throw new Error(
      extractReadableError(err, "Could not create your account. Please try again.")
    );
  }
}

export async function loginWithTrailPass(
  payload: LoginPayload
): Promise<AuthSession> {
  if (!isBrowserOnline()) {
    throw new Error(OFFLINE_MESSAGE);
  }
  try {
    const data = await requestJson<AuthResponse>("/api/auth/login", {
      method: "POST",
      timeoutMs: AUTH_TIMEOUT_MS,
      body: {
        email: payload.email.trim(),
        password: payload.password,
      },
    });
    if (!isValidAuthSession(data)) {
      throw new Error("Could not complete sign in. Please try again.");
    }
    const clean: AuthSession = {
      token: data.token.trim(),
      user: sanitizeAuthUser(data.user),
    };
    setSession(clean);
    return clean;
  } catch (err) {
    throw new Error(
      extractReadableError(err, "Sign in failed. Please check your details.")
    );
  }
}

/**
 * Validates an existing Trail Pass token against GET /api/auth/me.
 * Never fires when signed out or offline. Clears local state only on 401.
 */
export async function validateStoredSession(): Promise<AuthSession | null> {
  ensureInitialized();
  const active = currentSession;
  if (!active || !active.token || !isBrowserOnline() || validationInFlight) {
    return active;
  }
  validationInFlight = true;
  try {
    const data = await requestJson<AuthMeResponse>("/api/auth/me", {
      method: "GET",
      timeoutMs: AUTH_TIMEOUT_MS,
      headers: { Authorization: `Bearer ${active.token}` },
    });
    if (isRecord(data) && isValidAuthUser(data.user)) {
      const refreshed: AuthSession = {
        token: active.token,
        user: sanitizeAuthUser(data.user),
      };
      setSession(refreshed);
      return refreshed;
    }
    return active;
  } catch (err) {
    if (isApiClientError(err) && err.status === 401) {
      setSession(null);
      return null;
    }
    // Keep cached display profile when offline or backend is temporarily unavailable.
    return active;
  } finally {
    validationInFlight = false;
  }
}

export async function logoutTrailPass(): Promise<void> {
  ensureInitialized();
  const active = currentSession;
  setSession(null);
  if (!active?.token || !isBrowserOnline()) {
    return;
  }
  try {
    await requestJson<{ logged_out: boolean }>("/api/auth/logout", {
      method: "POST",
      timeoutMs: AUTH_TIMEOUT_MS,
      headers: { Authorization: `Bearer ${active.token}` },
    });
  } catch {
    // Local session is already cleared; never block sign out on hill network drops.
  }
}
