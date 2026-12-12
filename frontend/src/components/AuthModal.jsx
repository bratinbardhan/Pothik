import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Mail,
  Lock,
  User,
  MapPin,
  AlertTriangle,
  LogIn,
  UserPlus,
} from "lucide-react";
import { loginUser, signupUser } from "../api";

export default function AuthModal({ open, initialMode = "login", onClose, onAuthSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [homeCity, setHomeCity] = useState("Siliguri");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onClose?.();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const cleanName = name.trim();
    const cleanCity = homeCity.trim() || "Siliguri";
    const cleanEmail = email.trim();

    if (mode === "signup" && !cleanName) {
      setError("Please enter your full name.");
      return;
    }
    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    try {
      const data =
        mode === "signup"
          ? await signupUser({
              name: cleanName,
              email: cleanEmail,
              password,
              home_city: cleanCity,
            })
          : await loginUser({ email: cleanEmail, password });
      if (!data?.token || !data?.user) {
        throw new Error("Could not complete sign in. Please try again.");
      }
      onAuthSuccess?.(data);
      setPassword("");
      onClose?.();
    } catch (err) {
      const msg =
        typeof err?.message === "string" && err.message.trim()
          ? err.message
          : "Authentication failed. Please check your details.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101E20]/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Pothik Account Access"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose?.();
            }
          }}
        >
          <motion.div
            key="auth-modal-panel"
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#162A2C]/15 bg-[#FAF8F3] text-[#162A2C] shadow-[0_24px_54px_rgba(16,30,32,0.22)]"
          >
            <div className="h-[3px] w-full bg-[#162A2C]" aria-hidden="true" />

            {/* Sunlit Editorial Header */}
            <div className="border-b border-[#162A2C]/10 px-6 pt-6 pb-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-sm font-bold tracking-tight text-[#162A2C]">
                  pothik<span className="text-[#C87D1E]">.</span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sign in dialog"
                  className="rounded-lg p-1.5 text-[#162A2C]/55 transition-colors hover:bg-[#162A2C]/8 hover:text-[#162A2C] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h2 className="font-display mt-2 text-2xl font-bold leading-tight text-[#162A2C]">
                {mode === "signup" ? "Create an account" : "Sign in"}
              </h2>
              <p className="mt-1 text-xs text-[#162A2C]/65">
                {mode === "signup"
                  ? "Save routes, crew rooms, and trip budgets across devices."
                  : "Pick up your saved routes, crew rooms, and trip budgets."}
              </p>
            </div>

            {/* Form Body */}
            <div className="px-6 pt-4 pb-6">
              {/* Underline Tab Switcher */}
              <div className="flex items-center gap-6 border-b border-[#162A2C]/10 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`-mb-px border-b-2 pb-2.5 transition-colors duration-150 cursor-pointer ${
                    mode === "login"
                      ? "border-[#162A2C] text-[#162A2C]"
                      : "border-transparent text-[#162A2C]/55 hover:text-[#162A2C]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className={`-mb-px border-b-2 pb-2.5 transition-colors duration-150 cursor-pointer ${
                    mode === "signup"
                      ? "border-[#162A2C] text-[#162A2C]"
                      : "border-transparent text-[#162A2C]/55 hover:text-[#162A2C]"
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === "signup" && (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pothik-auth-name"
                        className="mb-1.5 block text-xs font-semibold text-[#162A2C]/85"
                      >
                        Full name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#162A2C]/45" />
                        <input
                          id="pothik-auth-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="Aarav Sen"
                          className="w-full rounded-xl border border-[#162A2C]/18 bg-white py-2.5 pl-9 pr-3 text-sm text-[#162A2C] transition-colors focus:border-[#162A2C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="pothik-auth-city"
                        className="mb-1.5 block text-xs font-semibold text-[#162A2C]/85"
                      >
                        Home city
                      </label>
                      <div className="relative">
                        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#162A2C]/45" />
                        <input
                          id="pothik-auth-city"
                          type="text"
                          value={homeCity}
                          onChange={(e) => {
                            setHomeCity(e.target.value);
                            if (error) setError("");
                          }}
                          placeholder="Siliguri"
                          className="w-full rounded-xl border border-[#162A2C]/18 bg-white py-2.5 pl-9 pr-3 text-sm text-[#162A2C] transition-colors focus:border-[#162A2C] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="pothik-auth-email"
                    className="mb-1.5 block text-xs font-semibold text-[#162A2C]/85"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#162A2C]/45" />
                    <input
                      id="pothik-auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#162A2C]/18 bg-white py-2.5 pl-9 pr-3 text-sm text-[#162A2C] transition-colors focus:border-[#162A2C] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pothik-auth-password"
                    className="mb-1.5 block text-xs font-semibold text-[#162A2C]/85"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#162A2C]/45" />
                    <input
                      id="pothik-auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-[#162A2C]/18 bg-white py-2.5 pl-9 pr-3 text-sm text-[#162A2C] transition-colors focus:border-[#162A2C] focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#B83227]/25 bg-[#B83227]/8 px-3.5 py-2.5 text-xs font-medium text-[#B83227]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="pothik-btn-primary mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#162A2C] px-4 py-2.5 text-sm font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] disabled:opacity-60 cursor-pointer"
                >
                  {mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                  {loading
                    ? "Please wait..."
                    : mode === "signup"
                    ? "Create account"
                    : "Sign in"}
                </button>
              </form>

              <p className="mt-5 border-t border-[#162A2C]/10 pt-4 text-center text-xs text-[#162A2C]/65">
                {mode === "signup" ? "Already have an account?" : "New to Pothik?"}
                <button
                  type="button"
                  onClick={() => switchMode(mode === "signup" ? "login" : "signup")}
                  className="ml-1.5 font-semibold text-[#162A2C] underline underline-offset-4 transition-colors hover:text-[#C87D1E] cursor-pointer"
                >
                  {mode === "signup" ? "Sign in" : "Create an account"}
                </button>
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
