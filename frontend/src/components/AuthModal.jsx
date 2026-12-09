import React, { useEffect, useState } from "react";
import {
  X,
  Mail,
  Lock,
  User,
  MapPin,
  AlertTriangle,
  LogIn,
  UserPlus,
  Mountain,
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

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data =
        mode === "signup"
          ? await signupUser({ name, email, password, home_city: homeCity })
          : await loginUser({ email, password });
      onAuthSuccess?.(data);
      setPassword("");
      onClose?.();
    } catch (err) {
      setError(err.message || "Authentication failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2D3A]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pothik Account Access"
    >
      <div className="pothik-modal-enter w-full max-w-md overflow-hidden rounded-[24px] border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_24px_60px_rgba(20,35,48,0.28)]">
        {/* Crafted Himalayan Pass Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#2A4356] via-[#22394A] to-[#1C382B] px-6 pt-6 pb-8 text-[#FDFBF7]">
          <svg
            viewBox="0 0 420 70"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full opacity-25"
            aria-hidden="true"
          >
            <path
              d="M0,70 L65,28 L135,54 L220,16 L305,48 L375,22 L420,42 L420,70 Z"
              fill="#FDFBF7"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 border border-white/15">
                <Mountain className="h-4 w-4 text-[#D48822]" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-[#F5EFE4]/85">
                Pothik Traveler Pass
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="rounded-full bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 className="font-display relative z-10 mt-4 text-2xl font-bold leading-tight text-white">
            {mode === "signup" ? "Begin your trail journal" : "Welcome back to the hills"}
          </h2>
          <p className="relative z-10 mt-1.5 text-xs leading-relaxed text-[#FDFBF7]/75">
            {mode === "signup"
              ? "Save itineraries, sync group splits, and share live rooms across devices."
              : "Sign in to pick up your saved routes, crew rooms, and trip budgets."}
          </p>
        </div>

        {/* Form Body */}
        <div className="px-6 py-5">
          {/* Smooth Single-Modal Mode Switcher */}
          <div className="grid grid-cols-2 rounded-full border border-[#2A4356]/12 bg-[#F4EFE4] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`rounded-full py-2 transition-all duration-200 ${
                mode === "login"
                  ? "bg-white text-[#2A4356] shadow-sm"
                  : "text-[#2A4356]/65 hover:text-[#2A4356]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              className={`rounded-full py-2 transition-all duration-200 ${
                mode === "signup"
                  ? "bg-white text-[#2A4356] shadow-sm"
                  : "text-[#2A4356]/65 hover:text-[#2A4356]"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === "signup" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A4356]/80">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sen"
                      className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] py-2 pl-9 pr-3 text-sm transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A4356]/80">
                    Home city
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                    <input
                      type="text"
                      value={homeCity}
                      onChange={(e) => setHomeCity(e.target.value)}
                      placeholder="Siliguri"
                      className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] py-2 pl-9 pr-3 text-sm transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A4356]/80">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] py-2 pl-9 pr-3 text-sm transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A4356]/80">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] py-2 pl-9 pr-3 text-sm transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 p-3 text-xs font-medium text-[#C0392B]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="pothik-btn-primary mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#235631] disabled:opacity-60"
            >
              {mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              {loading
                ? "Please wait..."
                : mode === "signup"
                ? "Create Traveler Account"
                : "Sign In to Pothik"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
