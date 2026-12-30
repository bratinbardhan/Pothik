import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Lock,
  LogIn,
  Mail,
  MapPin,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { registerOverlayBackHandler } from "@/native/overlayBackStack";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  loginWithTrailPass,
  signupWithTrailPass,
  type AuthSession,
} from "./authClient";

export type AuthMode = "login" | "signup";

export interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthSuccess?: (session: AuthSession) => void;
}

export function AuthModal({
  open,
  initialMode = "login",
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [homeCity, setHomeCity] = useState("Siliguri");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousFocus =
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const unregisterBack = registerOverlayBackHandler(() => {
      onCloseRef.current();
    });

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      firstInputRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      unregisterBack();
      previousFocus?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const switchMode = (nextMode: AuthMode): void => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError("");

    const cleanName = name.trim();
    const cleanCity = homeCity.trim() || "Siliguri";
    const cleanEmail = email.trim();

    if (mode === "signup" && cleanName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);
    try {
      const session =
        mode === "signup"
          ? await signupWithTrailPass({
              name: cleanName,
              email: cleanEmail,
              password,
              home_city: cleanCity,
            })
          : await loginWithTrailPass({
              email: cleanEmail,
              password,
            });
      setPassword("");
      onAuthSuccess?.(session);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message.trim()
          : "Authentication failed. Please check your details.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const modalContent = (
    <div
      data-testid="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pothik-auth-modal-title"
      aria-describedby="pothik-auth-modal-desc"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print-hidden",
        highContrast || trailMode
          ? "bg-[#132625]/60"
          : "bg-[#132625]/45 backdrop-blur-[2px]"
      )}
    >
      <div
        className={cn(
          "pothik-card-floating max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] safe-pb sm:max-w-md sm:rounded-2xl"
        )}
      >
        <div className="h-[3px] w-full bg-[#1B5E3F]" aria-hidden="true" />
        <div className="pt-2.5 sm:hidden" aria-hidden="true">
          <div className="mx-auto h-1 w-10 rounded-full bg-[#132625]/20" />
        </div>

        <div className="border-b border-[color:var(--pothik-hairline)] bg-[#FBF9F4] px-4 pt-4 pb-4 sm:px-6 sm:pt-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-sm font-semibold tracking-tight text-[#132625]">
              pothik
              <span className="text-[#C97A1B]" aria-hidden="true">
                .
              </span>{" "}
              <span className="font-sans text-xs font-medium text-[#3B5250]">
                Trail Pass
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#3B5250] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <h2
            id="pothik-auth-modal-title"
            className="mt-2 font-display text-2xl font-semibold leading-tight text-[#132625]"
          >
            {mode === "signup" ? "Create a Trail Pass" : "Sign in"}
          </h2>
          <p
            id="pothik-auth-modal-desc"
            className="mt-1 text-xs leading-relaxed text-[#3B5250]"
          >
            {mode === "signup"
              ? "Keep your saved routes, crew rooms, and trip budgets synced across devices."
              : "Pick up your saved routes, crew rooms, and trip budgets."}
          </p>
        </div>

        <div className="px-4 pt-4 pb-6 sm:px-6">
          <div
            role="tablist"
            aria-label="Trail Pass access mode"
            className="flex items-center gap-6 border-b border-[color:var(--pothik-hairline)] text-xs font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={cn(
                "-mb-px min-h-[44px] border-b-2 pb-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer",
                mode === "login"
                  ? "border-[#1B5E3F] text-[#1B5E3F]"
                  : "border-transparent text-[#3B5250] hover:text-[#132625]"
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => switchMode("signup")}
              className={cn(
                "-mb-px min-h-[44px] border-b-2 pb-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer",
                mode === "signup"
                  ? "border-[#1B5E3F] text-[#1B5E3F]"
                  : "border-transparent text-[#3B5250] hover:text-[#132625]"
              )}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "signup" ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pothik-auth-name"
                    className="mb-1.5 block text-xs font-semibold text-[#132625]"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      ref={firstInputRef}
                      id="pothik-auth-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        if (error) setError("");
                      }}
                      placeholder="Aarav Sen"
                      className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] py-2.5 pr-3 pl-9 text-base text-[#132625] transition-colors duration-150 focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pothik-auth-city"
                    className="mb-1.5 block text-xs font-semibold text-[#132625]"
                  >
                    Home city
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      id="pothik-auth-city"
                      type="text"
                      autoComplete="address-level2"
                      value={homeCity}
                      onChange={(event) => {
                        setHomeCity(event.target.value);
                        if (error) setError("");
                      }}
                      placeholder="Siliguri"
                      className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] py-2.5 pr-3 pl-9 text-base text-[#132625] transition-colors duration-150 focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="pothik-auth-email"
                className="mb-1.5 block text-xs font-semibold text-[#132625]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  ref={mode === "login" ? firstInputRef : undefined}
                  id="pothik-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="you@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] py-2.5 pr-3 pl-9 text-base text-[#132625] transition-colors duration-150 focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pothik-auth-password"
                className="mb-1.5 block text-xs font-semibold text-[#132625]"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="pothik-auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="At least 6 characters"
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] py-2.5 pr-3 pl-9 text-base text-[#132625] transition-colors duration-150 focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#B83227]/30 bg-[#B83227]/[0.08] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#B83227]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B5E3F] px-4 py-2.5 text-sm font-semibold text-[#FBF9F4] transition-colors duration-150 hover:bg-[#132625] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
            >
              {mode === "signup" ? (
                <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>
                {loading
                  ? "Please wait..."
                  : mode === "signup"
                    ? "Create account"
                    : "Sign in"}
              </span>
            </button>
          </form>

          <p className="mt-4 rounded-xl border border-[color:var(--pothik-hairline)] bg-[#F1ECE1] px-3.5 py-2.5 text-xs leading-relaxed text-[#3B5250]">
            <span className="font-semibold text-[#9A5B10]">Optional account:</span>{" "}
            you can plan routes offline and join crew room guest links without signing in.
          </p>

          <p className="mt-4 border-t border-[color:var(--pothik-hairline)] pt-4 text-center text-xs text-[#3B5250]">
            {mode === "signup"
              ? "Already have a Trail Pass?"
              : "New to Pothik?"}
            <button
              type="button"
              onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
              className="ml-1.5 inline-flex min-h-[44px] items-center font-semibold text-[#1B5E3F] underline underline-offset-4 transition-colors duration-150 hover:text-[#9A5B10] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
            >
              {mode === "signup" ? "Sign in" : "Create an account"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export default AuthModal;
