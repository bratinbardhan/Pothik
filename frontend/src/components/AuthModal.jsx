import React, { useEffect, useState } from "react";
import { X, Mail, Lock, User, MapPin, AlertTriangle, LogIn, UserPlus } from "lucide-react";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A4356]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] p-6 text-[#2A4356] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#2A4356]">
              {mode === "signup" ? "Create your Pothik account" : "Welcome back to Pothik"}
            </h2>
            <p className="mt-1 text-xs text-[#2A4356]/70">
              {mode === "signup"
                ? "Save your plans, sync with your crew, and access itineraries on any device."
                : "Sign in to sync your rooms, saved itineraries, and group splits."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#2A4356]/60 hover:bg-[#2A4356]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#2A4356]/8 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-lg py-2 transition ${
              mode === "login" ? "bg-white text-[#2A4356] shadow-sm" : "text-[#2A4356]/70"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError("");
            }}
            className={`rounded-lg py-2 transition ${
              mode === "signup" ? "bg-white text-[#2A4356] shadow-sm" : "text-[#2A4356]/70"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "signup" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#2A4356]/80">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Sen"
                    className="w-full rounded-xl border border-[#2A4356]/20 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#D48822] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#2A4356]/80">Home City</label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
                  <input
                    type="text"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="Siliguri"
                    className="w-full rounded-xl border border-[#2A4356]/20 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#D48822] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2A4356]/80">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#2A4356]/20 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#D48822] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2A4356]/80">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#2A4356]/45" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[#2A4356]/20 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#D48822] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D48822] px-4 py-2.5 text-sm font-semibold text-[#FDFBF7] transition hover:bg-[#b97319] disabled:opacity-60"
          >
            {mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {loading ? "Please wait..." : mode === "signup" ? "Create Account" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
