import React from "react";
import { motion } from "framer-motion";
import {
  Compass,
  Map,
  Wallet,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

const NAV_ITEMS = [
  {
    id: "explore",
    step: "01",
    label: "Discover",
    mobileLabel: "Discover",
    hint: "Vibe, picks & towns",
    icon: Compass,
  },
  {
    id: "route",
    step: "02",
    label: "Routes & Map",
    mobileLabel: "Routes",
    hint: "Corridors & itinerary",
    icon: Map,
  },
  {
    id: "budget",
    step: "03",
    label: "Budget & Split",
    mobileLabel: "Budget",
    hint: "Calculator & ledger",
    icon: Wallet,
  },
  {
    id: "crew",
    step: "04",
    label: "Crew & Care",
    mobileLabel: "Crew",
    hint: "Room, meetup & health",
    icon: Users,
  },
];

export function DesktopSidebarNav({
  activeTab = "explore",
  onSelectTab,
  collapsed = false,
  onToggleCollapse,
}) {
  const { highContrast, reduceMotion } = usePreferences();

  return (
    <div
      className={`sticky top-5 hidden shrink-0 flex-col transition-all duration-300 lg:flex ${
        collapsed ? "w-[92px]" : "w-72"
      }`}
    >
      {/* Hanging Himalayan Tea-Creeper Holding the Sidebar */}
      {!highContrast && (
        <div
          className={`pointer-events-none relative -mb-3 flex justify-between px-3 ${
            reduceMotion ? "" : "creeper-sway-gentle"
          }`}
          aria-hidden="true"
        >
          {/* Left vine stem + tea leaves + cherry blossom bud */}
          <svg width="56" height="42" viewBox="0 0 56 42" className="overflow-visible">
            <path
              d="M16,-14 C16,2 22,12 19,28 C17,34 15,38 18,44"
              fill="none"
              stroke="#1B5E3F"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M18,10 C8,6 4,12 10,18 C14,17 17,14 18,10 Z" fill="#1B5E3F" />
            <path d="M19,20 C29,15 35,20 28,27 C24,26 21,23 19,20 Z" fill="#1B5E3F" fillOpacity="0.82" />
            <circle cx="15" cy="30" r="3.2" fill="#F2AEBE" />
            <circle cx="15" cy="30" r="1.2" fill="#C97A1B" />
          </svg>

          {/* Right vine stem (hidden only when tightly collapsed) */}
          {!collapsed && (
            <svg width="56" height="42" viewBox="0 0 56 42" className="overflow-visible">
              <path
                d="M40,-14 C39,4 34,14 37,29 C39,35 41,39 38,44"
                fill="none"
                stroke="#1B5E3F"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M38,12 C48,8 52,14 45,20 C41,19 39,16 38,12 Z" fill="#1B5E3F" />
              <path d="M36,22 C26,18 22,24 28,30 C32,29 35,26 36,22 Z" fill="#1B5E3F" fillOpacity="0.8" />
              <circle cx="40" cy="31" r="3" fill="#F2AEBE" />
              <circle cx="40" cy="31" r="1.1" fill="#C97A1B" />
            </svg>
          )}
        </div>
      )}

      {/* Main Grounded Sidebar Card */}
      <aside
        aria-label="Trip Planner Sections"
        className="relative flex min-h-[480px] flex-col justify-between overflow-hidden rounded-[22px] border border-[#132625]/15 bg-gradient-to-b from-[#FFFFFF] via-[#FBF9F4] to-[#F1ECE1] p-4 shadow-[0_14px_34px_rgba(19,38,37,0.08)]"
      >
        {/* Top Trail Signboard Rim */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#1B5E3F] via-[#C97A1B] to-[#132625]"
          aria-hidden="true"
        />

        {/* Delicate trailing creeper tendril along left inner edge */}
        {!highContrast && !collapsed && (
          <svg
            width="28"
            height="140"
            viewBox="0 0 28 140"
            className="pointer-events-none absolute left-0 top-2 opacity-30"
            aria-hidden="true"
          >
            <path
              d="M6,0 C14,26 2,52 12,82 C18,102 6,120 10,140"
              fill="none"
              stroke="#1B5E3F"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path d="M9,34 C19,29 22,36 14,41 Z" fill="#1B5E3F" />
            <path d="M11,80 C21,76 23,84 15,88 Z" fill="#1B5E3F" />
            <circle cx="10" cy="112" r="2.6" fill="#EFA1B3" />
          </svg>
        )}

        <div>
          {/* Header Row */}
          <div
            className={`mb-4 mt-1 flex items-center border-b border-[#132625]/12 pb-3 ${
              collapsed ? "justify-center" : "justify-between px-1"
            }`}
          >
            {!collapsed && (
              <div>
                <span className="block font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1B5E3F]">
                  Trail Compass
                </span>
                <span className="font-display text-base font-bold text-[#132625]">
                  Trip Workspace
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="rounded-xl border border-[#132625]/15 bg-white p-2 text-[#3B5250] shadow-sm transition hover:border-[#C97A1B] hover:text-[#132625] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-[#C97A1B]" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* 4 Main Step Tabs */}
          <nav className="relative flex flex-col gap-2">
            {!collapsed && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-8 left-[32px] top-8 z-0 w-px bg-gradient-to-b from-[#1B5E3F]/25 via-[#C97A1B]/35 to-[#132625]/20"
              />
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab?.(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  title={collapsed ? `${item.step} ${item.label}` : undefined}
                  className={`group relative z-10 flex items-center rounded-2xl border transition-colors duration-150 cursor-pointer ${
                    collapsed
                      ? "flex-col justify-center gap-1 px-2 py-3.5"
                      : "gap-3.5 px-3.5 py-3.5 text-left"
                  } ${
                    isActive
                      ? "border-transparent bg-transparent text-[#FBF9F4]"
                      : "border-transparent bg-white/80 text-[#132625] hover:border-[#C97A1B]/45 hover:bg-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="pothik-desktop-nav-pill"
                      aria-hidden="true"
                      transition={{
                        duration: reduceMotion ? 0 : 0.22,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="pointer-events-none absolute inset-0 rounded-2xl border border-[#132625] bg-[#132625] shadow-[0_8px_18px_rgba(19,38,37,0.22)]"
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      isActive
                        ? "bg-white/15 text-[#C97A1B]"
                        : "bg-[#F1ECE1] text-[#132625]/80 group-hover:bg-[#1B5E3F]/12 group-hover:text-[#1B5E3F]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  {collapsed ? (
                    <span
                      className={`relative z-10 font-mono-num text-[11px] font-semibold ${
                        isActive ? "text-[#C97A1B]" : "text-[#3B5250]"
                      }`}
                    >
                      {item.step}
                    </span>
                  ) : (
                    <div className="relative z-10 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate text-sm font-bold leading-tight">
                          <span
                            className={`font-mono-num mr-1.5 text-xs font-semibold ${
                              isActive ? "text-[#C97A1B]" : "text-[#1B5E3F]"
                            }`}
                          >
                            {item.step}
                          </span>
                          {item.label}
                        </div>
                        {isActive && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
                        )}
                      </div>
                      <div
                        className={`mt-0.5 truncate text-xs ${
                          isActive ? "text-[#FBF9F4]/80" : "text-[#3B5250]"
                        }`}
                      >
                        {item.hint}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Regional Trail Badge */}
        {!collapsed ? (
          <div className="mt-6 rounded-2xl border border-[#132625]/14 bg-[#F1ECE1]/90 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.15em] text-[#1B5E3F]">
                  Northeast Trails
                </p>
                <p className="font-display text-xs font-bold text-[#132625]">
                  Tea Hills &amp; Tiger Forests
                </p>
              </div>
              <svg width="36" height="32" viewBox="0 0 40 36" aria-hidden="true">
                <path d="M8,28 C12,14 24,8 34,12 C26,22 18,28 8,28 Z" fill="#1B5E3F" fillOpacity="0.88" />
                <path d="M12,26 C18,18 24,14 31,13" stroke="#FBF9F4" strokeWidth="1.2" fill="none" />
                <path d="M6,16 C10,10 17,8 22,10" stroke="#C97A1B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                <path d="M5,21 C9,17 13,16 17,17" stroke="#C97A1B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              </svg>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#3B5250]">
              Tailored for Siliguri, Darjeeling tea estates, Dooars sanctuaries, and Sikkim passes.
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#132625]/10 pt-2">
              <span className="font-mono-num text-[10px] font-medium tracking-tight text-[#3B5250]">
                পথিক · 26.73°N · 88.40°E
              </span>
              <span className="font-mono-num text-[10px] font-semibold text-[#1B5E3F]">
                122m–2,100m
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex justify-center pb-1" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 40 36">
              <path d="M8,28 C12,14 24,8 34,12 C26,22 18,28 8,28 Z" fill="#1B5E3F" />
              <path d="M7,16 C12,10 18,8 23,10" stroke="#C97A1B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            </svg>
          </div>
        )}
      </aside>
    </div>
  );
}

export function MobileBottomNav({ activeTab = "explore", onSelectTab }) {
  const { reduceMotion } = usePreferences();

  return (
    <nav
      aria-label="Mobile Trip Navigation"
      className="pothik-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#132625]/12 bg-[#FBF9F4]/95 backdrop-blur-md shadow-[0_-6px_24px_rgba(19,38,37,0.10)] lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab?.(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition cursor-pointer ${
                isActive
                  ? "font-bold text-[#132625]"
                  : "font-medium text-[#3B5250] hover:text-[#132625]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="pothik-mobile-nav-pill"
                  aria-hidden="true"
                  transition={{
                    duration: reduceMotion ? 0 : 0.22,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-none absolute inset-x-4 top-0 h-0.5 rounded-full bg-[#C97A1B]"
                />
              )}
              <Icon
                className={`h-5 w-5 ${
                  isActive ? "text-[#C97A1B]" : "text-[#3B5250]"
                }`}
              />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
