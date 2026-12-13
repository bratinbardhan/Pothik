import React, { useEffect, useMemo, useRef, useState } from "react";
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

  const sectionIdsKey = sections
    .map((sec) => sec?.id)
    .filter(Boolean)
    .join("|");
  const sectionIds = useMemo(
    () => (sectionIdsKey ? sectionIdsKey.split("|") : []),
    [sectionIdsKey]
  );
  const [activeSectionId, setActiveSectionId] = useState(
    () => sectionIds[0] || ""
  );
  const clickLockUntilRef = useRef(0);

  usePageMeta({
    title: metaTitle || title,
    description: metaDescription || subtitle,
    path: path || pathname,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  useEffect(() => {
    setActiveSectionId(sectionIds[0] || "");
  }, [pathname, sectionIdsKey]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.IntersectionObserver !== "function" ||
      sectionIds.length === 0
    ) {
      return undefined;
    }

    const targets = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (targets.length === 0) return undefined;

    const visibleIds = new Set();
    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleIds.add(entry.target.id);
          } else {
            visibleIds.delete(entry.target.id);
          }
        }
        if (Date.now() < clickLockUntilRef.current) return;
        const firstVisible = sectionIds.find((id) => visibleIds.has(id));
        if (firstVisible) {
          setActiveSectionId(firstVisible);
        }
      },
      {
        rootMargin: "-118px 0px -54% 0px",
        threshold: 0,
      }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname, sectionIdsKey, sectionIds]);

  function handleJumpSection(id) {
    setActiveSectionId(id);
    clickLockUntilRef.current = reduceMotion ? 0 : Date.now() + 650;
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
      <header className="sticky top-0 z-30 border-b border-[#132625]/12 bg-[#FBF9F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full pe-2 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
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
            className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1B5E3F] ps-3.5 pe-4 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F4]"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Planner</span>
          </Link>
        </div>

        {/* Cross-Page Editorial Strip (Horizontal Scroll on Phones) */}
        <nav
          aria-label="Trust, legal and guide pages"
          className="border-t border-[#132625]/[0.08] bg-[#F1ECE1]/55"
        >
          <div className="pothik-no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:px-6 lg:px-8">
            {EDITORIAL_NAV_LINKS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] sm:min-h-[36px] ${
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
      <section
        className={`relative border-b border-[#132625]/10 ${
          highContrast
            ? "bg-[#FFFFFF]"
            : "bg-gradient-to-b from-[#FBF9F4] via-[#FBF9F4] to-[#F1ECE1]/40"
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 pb-7 pt-7 sm:px-6 sm:pb-9 sm:pt-10 lg:px-8">
          <div className="max-w-3xl">
            <p className="pothik-eyebrow inline-flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>{eyebrow}</span>
            </p>
            <h1 className="font-display mt-2.5 text-3xl font-bold leading-tight tracking-tight text-[#132625] sm:text-5xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-3 text-sm leading-relaxed text-[#3B5250] sm:text-base">
                {subtitle}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#132625]/[0.08] pt-4 text-xs text-[#3B5250]">
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                <span>Updated {lastUpdated}</span>
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                <span>{readTime}</span>
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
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
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 pb-10 pt-8 outline-none sm:px-6 sm:pt-10 lg:px-8"
      >
        {/* Mobile Section Jump Strip */}
        {sections.length > 0 && (
          <div className="mb-7 lg:hidden">
            <p className="font-mono-num mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
              On this page
            </p>
            <div className="pothik-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {sections.map((sec, idx) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    aria-current={isActive ? "location" : undefined}
                    onClick={() => handleJumpSection(sec.id)}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] ${
                      isActive
                        ? "border-[#C97A1B] bg-[#FFFFFF] font-semibold text-[#132625]"
                        : "border-[#132625]/12 bg-[#FFFFFF] font-medium text-[#3B5250] hover:border-[#C97A1B] hover:text-[#132625]"
                    }`}
                  >
                    <span className="font-mono-num text-[10px] font-semibold text-[#C97A1B]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Sticky Desktop Table of Contents */}
          {sections.length > 0 && (
            <aside className="hidden lg:col-span-3 lg:block">
              <nav
                aria-label="Section table of contents"
                className={`sticky top-28 rounded-2xl border p-4 ${
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[#132625]/10 bg-[#F1ECE1]/60"
                }`}
              >
                <p className="font-mono-num border-b border-[#132625]/[0.08] pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
                  Contents
                </p>
                <ol className="mt-2.5 space-y-1">
                  {sections.map((sec, idx) => {
                    const isActive = activeSectionId === sec.id;
                    return (
                      <li key={sec.id}>
                        <button
                          type="button"
                          aria-current={isActive ? "location" : undefined}
                          onClick={() => handleJumpSection(sec.id)}
                          className={`group flex min-h-[36px] w-full items-start gap-2 rounded-e-lg border-s-2 py-1.5 pe-2.5 ps-2.5 text-start text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] ${
                            isActive
                              ? "border-[#C97A1B] bg-[#FFFFFF] font-semibold text-[#132625]"
                              : "border-transparent font-medium text-[#3B5250] hover:bg-[#FFFFFF]/80 hover:text-[#132625]"
                          }`}
                        >
                          <span
                            className={`font-mono-num mt-0.5 text-[10px] font-semibold ${
                              isActive
                                ? "text-[#C97A1B]"
                                : "text-[#C97A1B]/85 group-hover:text-[#C97A1B]"
                            }`}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="leading-snug">{sec.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </aside>
          )}

          {/* Primary Document Article (Comfortable Editorial Reading Measure) */}
          <article
            className={
              sections.length > 0
                ? "min-w-0 max-w-3xl space-y-8 lg:col-span-9"
                : "mx-auto min-w-0 max-w-3xl space-y-8 lg:col-span-12"
            }
          >
            <div className="space-y-8">{children}</div>

            {/* Quiet End-of-Document Navigation Strip */}
            <div
              className={`mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#132625]/12 bg-[#F1ECE1]/65"
              }`}
            >
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-[#132625]">
                  Ready to plan your next hill corridor?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
                  Return to Siliguri Gateway to compare real routes, strict budget tiers, and offline Trip Passes.
                </p>
              </div>
              <Link
                to="/"
                className="pothik-tactile-btn inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#1B5E3F] ps-4 pe-5 text-xs font-bold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1ECE1]"
              >
                <Compass className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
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
