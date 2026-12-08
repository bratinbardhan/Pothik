import React from "react";
import {
  Compass,
  Map,
  Wallet,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

const NAV_ITEMS = [
  {
    id: "explore",
    step: "01",
    label: "Discover",
    mobileLabel: "Discover",
    hint: "Vibe, picks & why",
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
  return (
    <aside
      aria-label="Trip Planner Sections"
      className={`sticky top-6 hidden shrink-0 flex-col rounded-2xl border border-[#2A4356]/12 bg-white/95 p-3 shadow-sm backdrop-blur-md transition-all duration-300 lg:flex ${
        collapsed ? "w-[76px]" : "w-60"
      }`}
    >
      <div
        className={`mb-3 flex items-center border-b border-[#2A4356]/10 pb-2.5 ${
          collapsed ? "justify-center" : "justify-between px-1"
        }`}
      >
        {!collapsed && (
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/60">
            Trip Workspace
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="rounded-lg p-1.5 text-[#2A4356]/70 transition hover:bg-[#FDFBF7] hover:text-[#2A4356]"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4 text-[#D48822]" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex flex-col gap-1.5">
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
              className={`group flex items-center rounded-xl transition ${
                collapsed
                  ? "flex-col justify-center gap-1 px-2 py-2.5"
                  : "gap-3 px-3 py-2.5 text-left"
              } ${
                isActive
                  ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                  : "text-[#2A4356] hover:bg-[#FDFBF7]"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                  isActive
                    ? "bg-white/15 text-[#D48822]"
                    : "bg-[#FDFBF7] text-[#2A4356]/75 group-hover:text-[#D48822]"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>

              {collapsed ? (
                <span
                  className={`text-[10px] font-bold ${
                    isActive ? "text-[#D48822]" : "text-[#2A4356]/65"
                  }`}
                >
                  {item.step}
                </span>
              ) : (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold leading-tight">
                    <span
                      className={`mr-1.5 text-xs font-extrabold ${
                        isActive ? "text-[#D48822]" : "text-[#2A4356]/45"
                      }`}
                    >
                      {item.step}
                    </span>
                    {item.label}
                  </div>
                  <div
                    className={`mt-0.5 truncate text-[11px] ${
                      isActive ? "text-[#FDFBF7]/75" : "text-[#2A4356]/60"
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
    </aside>
  );
}

export function MobileBottomNav({ activeTab = "explore", onSelectTab }) {
  return (
    <nav
      aria-label="Mobile Trip Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#2A4356]/15 bg-[#FDFBF7]/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(42,67,86,0.08)] lg:hidden"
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
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] transition ${
                isActive
                  ? "font-bold text-[#2A4356]"
                  : "font-medium text-[#2A4356]/60 hover:text-[#2A4356]"
              }`}
            >
              {isActive && (
                <span className="absolute inset-x-4 top-0 h-0.5 rounded-b-full bg-[#D48822]" />
              )}
              <Icon
                className={`h-5 w-5 ${
                  isActive ? "text-[#D48822]" : "text-[#2A4356]/60"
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
