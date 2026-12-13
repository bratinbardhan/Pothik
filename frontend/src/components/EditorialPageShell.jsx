import React, { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, Calendar, Compass, ShieldCheck } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import usePageMeta from "../hooks/usePageMeta";
import MountainFooter from "./MountainFooter";

const EDITORIAL_NAV_LINKS = [
  { to: "/about", label: "About Pothik" },
  { to: "/help", label: "Help & Permits" },
  { to: "/disclaimer", label: "Hill Safety" },
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/cookies", label: "Cookies & Storage" },
];

export default function EditorialPageShell({
  eyebrow = "Pothik Trail Charter",
  title,
  subtitle,
  metaTitle,
  metaDescription,
  path,
  lastUpdated = "December 2026",
  readTime = "4 min read",
  sections = [],
  heroSlot = null,
  children,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const highContrast = Boolean(prefs.highContrast);

  usePageMeta({
    title: metaTitle || title,
    description: metaDescription || subtitle,
    path: path || pathname,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  function handleJumpSection(id) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#FBF9F4] text-[#132625]">
      {/* Keyboard & Screen-Reader Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-[#132625] focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-[#FBF9F4] focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Clean Branded Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#132625]/10 bg-[#FBF9F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full pr-2 transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C97A1B]/60 bg-[#132625]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z"
                  stroke="#FBF9F4"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <circle cx="17.5" cy="6.5" r="2" fill="#C97A1B" />
              </svg>
            </span>
            <span>
              <span className="font-display block text-xl font-bold leading-none text-[#132625]">
                pothik<span className="text-[#C97A1B]">.</span>
              </span>
              <span className="font-mono-num block text-[10px] uppercase tracking-[0.14em] text-[#3B5250]">
                পথিক · Regional Guide
              </span>
            </span>
          </Link>

          <Link
            to="/"
            className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1B5E3F] px-4 text-xs font-semibold text-[#FBF9F4] transition hover:bg-[#132625]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Planner</span>
          </Link>
        </div>

        {/* Cross-Page Editorial Strip (Horizontal Scroll on Phones) */}
        <nav
          aria-label="Trust, legal and guide pages"
          className="border-t border-[#132625]/[0.07] bg-[#F1ECE1]/60"
        >
          <div className="pothik-no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:px-6 lg:px-8">
            {EDITORIAL_NAV_LINKS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex min-h-[38px] shrink-0 items-center rounded-full px-3.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#132625] text-[#FBF9F4]"
                      : "text-[#3B5250] hover:bg-[#FFFFFF] hover:text-[#132625]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Editorial Document Masthead */}
      <section className="relative border-b border-[#132625]/10 bg-gradient-to-b from-[#F1ECE1]/85 to-[#FBF9F4]">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pb-10 sm:pt-12 lg:px-8">
          <div className="max-w-3xl">
            <p className="pothik-eyebrow inline-flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-[#C97A1B]" />
              <span>{eyebrow}</span>
            </p>
            <h1 className="font-display mt-3 text-3xl font-bold leading-tight tracking-tight text-[#132625] sm:text-5xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-3.5 text-sm leading-relaxed text-[#3B5250] sm:text-base">
                {subtitle}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#3B5250]">
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#C97A1B]" />
                <span>Updated {lastUpdated}</span>
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-[#1B5E3F]" />
                <span>{readTime}</span>
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1B5E3F]" />
                <span>North Bengal, Dooars &amp; Sikkim</span>
              </span>
            </div>
          </div>

          {heroSlot && <div className="mt-7">{heroSlot}</div>}
        </div>
      </section>

      {/* Two-Column Editorial Content & Sticky Section TOC */}
      <main
        id="main-content"
        className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pt-10 lg:px-8"
      >
        {/* Mobile Section Jump Strip */}
        {sections.length > 0 && (
          <div className="mb-6 lg:hidden">
            <p className="font-mono-num mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
              On this page
            </p>
            <div className="pothik-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {sections.map((sec, idx) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleJumpSection(sec.id)}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#132625]/12 bg-[#FFFFFF] px-3 text-xs font-medium text-[#132625] transition hover:border-[#C97A1B]"
                >
                  <span className="font-mono-num text-[10px] text-[#C97A1B]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{sec.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Sticky Desktop Table of Contents */}
          {sections.length > 0 && (
            <aside className="hidden lg:col-span-3 lg:block">
              <div className="sticky top-28 rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/70 p-4">
                <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
                  Contents
                </p>
                <ol className="mt-3 space-y-1">
                  {sections.map((sec, idx) => (
                    <li key={sec.id}>
                      <button
                        type="button"
                        onClick={() => handleJumpSection(sec.id)}
                        className="group flex min-h-[36px] w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-[#3B5250] transition hover:bg-[#FFFFFF] hover:text-[#132625]"
                      >
                        <span className="font-mono-num mt-0.5 text-[10px] font-semibold text-[#C97A1B]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="leading-snug">{sec.label}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          )}

          {/* Primary Document Article */}
          <article
            className={
              sections.length > 0
                ? "space-y-8 lg:col-span-9"
                : "space-y-8 lg:col-span-12"
            }
          >
            {children}

            {/* Quiet End-of-Document Navigation Strip */}
            <div
              className={`mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#132625]/12 bg-[#F1ECE1]/75"
              }`}
            >
              <div>
                <p className="font-display text-lg font-bold text-[#132625]">
                  Ready to plan your next hill corridor?
                </p>
                <p className="mt-0.5 text-xs text-[#3B5250]">
                  Return to Siliguri Gateway to compare real routes, strict budget tiers, and offline Trip Passes.
                </p>
              </div>
              <Link
                to="/"
                className="pothik-tactile-btn inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#1B5E3F] px-5 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#132625]"
              >
                <Compass className="h-4 w-4 text-[#C97A1B]" />
                <span>Open Pothik Planner</span>
              </Link>
            </div>
          </article>
        </div>
      </main>

      {/* Existing Panoramic Right-to-Left Heritage Footer */}
      <MountainFooter
        onNavigateTab={(tab) => navigate(`/?tab=${encodeURIComponent(tab)}`)}
        onSelectDestination={(spot) =>
          navigate(
            `/?dest=${encodeURIComponent(spot?.destination_name || "Darjeeling")}`
          )
        }
        onOpenSos={() => navigate("/offline")}
        onOpenAccessibility={() => navigate("/?a11y=1")}
      />
    </div>
  );
}
