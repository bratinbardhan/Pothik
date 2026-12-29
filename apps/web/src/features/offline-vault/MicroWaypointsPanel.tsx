import { useMemo, useState } from "react";
import {
  Banknote,
  Fuel,
  Hospital,
  MapPin,
  Search,
  ShieldAlert,
  SignalZero,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { EmptyState } from "@/design-system/EmptyState";
import { triggerLightTick } from "@/design-system/haptics";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  filterMicroWaypoints,
  MICRO_WAYPOINT_CATEGORIES,
  OFFLINE_MICRO_WAYPOINTS,
  type MicroWaypointCategory,
  type MicroWaypointEntry,
} from "./microWaypointsData";

function renderCategoryIcon(category: MicroWaypointCategory) {
  switch (category) {
    case "atm":
      return (
        <Banknote
          className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "fuel":
      return (
        <Fuel
          className="h-3.5 w-3.5 shrink-0 text-[#132625]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "dead_zone":
      return (
        <SignalZero
          className="h-3.5 w-3.5 shrink-0 text-[#B83227]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "checkpost":
      return (
        <ShieldAlert
          className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "hospital":
      return (
        <Hospital
          className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

function getWaypointRailClass(
  category: MicroWaypointCategory,
  highContrast: boolean
): string {
  if (highContrast) {
    return "border-l-[3px] border-l-[#132625]";
  }
  if (category === "dead_zone") {
    return "border-l-[3px] border-l-[#B83227]";
  }
  if (category === "checkpost") {
    return "border-l-[3px] border-l-[#C97A1B]";
  }
  if (category === "hospital") {
    return "border-l-[3px] border-l-[#1B5E3F]";
  }
  return "";
}

function getCategoryBadgeMeta(wp: MicroWaypointEntry): {
  label: string;
  tone: "alert" | "advisory" | "verified" | "neutral";
} {
  switch (wp.category) {
    case "dead_zone":
      return { label: "Dead Zone", tone: "alert" };
    case "checkpost":
      return { label: "Checkpost", tone: "advisory" };
    case "hospital":
      return { label: "Hospital", tone: "verified" };
    case "atm":
      return { label: "ATM", tone: "verified" };
    case "fuel":
      return { label: "Fuel", tone: "neutral" };
  }
}

export function MicroWaypointsPanel() {
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [activeCategory, setActiveCategory] = useState<
    "all" | MicroWaypointCategory
  >("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredWaypoints = useMemo(
    () =>
      filterMicroWaypoints(OFFLINE_MICRO_WAYPOINTS, {
        category: activeCategory,
        query: searchQuery,
      }),
    [activeCategory, searchQuery]
  );

  const handleCategoryClick = (next: "all" | MicroWaypointCategory): void => {
    void triggerLightTick();
    setActiveCategory(next);
  };

  const handleClearFilter = (): void => {
    void triggerLightTick();
    setActiveCategory("all");
    setSearchQuery("");
  };

  return (
    <EditorialCard
      as="section"
      tone="canvas"
      padding="md"
      data-testid="micro-waypoints-panel"
      aria-label="Offline corridor micro-waypoints directory"
      className="space-y-4"
    >
      <SectionHeader
        as="h2"
        eyebrow="Corridor Field Markers"
        title="Offline ATMs, Fuel & Dead Zones"
        subtitle="Last reliable cash points, highway fuel stops, checkpost hours, and cellular blackspots bundled offline."
        action={
          <StatusBadge tone="verified" size="sm">
            Bundled Offline
          </StatusBadge>
        }
      />

      <div className="flex min-w-0 flex-col gap-3">
        <div className="relative min-w-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="waypoint-search-input"
            aria-label="Filter corridor waypoints"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Filter by corridor, town, or service (e.g., Rangpo, Sevoke, ATM)"
            className={cn(
              "min-h-[44px] w-full rounded-xl border bg-[var(--pothik-surface)] py-2 pr-3 pl-9 text-base text-[#132625] placeholder:text-[#3B5250]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm",
              highContrast
                ? "border-[#132625]"
                : "border-[color:var(--pothik-hairline)]"
            )}
          />
        </div>

        <div
          role="group"
          aria-label="Waypoint category filters"
          className="flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          <button
            type="button"
            data-testid="waypoint-filter-all"
            aria-pressed={activeCategory === "all"}
            onClick={() => handleCategoryClick("all")}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              activeCategory === "all"
                ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                : highContrast
                  ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                  : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#3B5250] hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625]"
            )}
          >
            All Waypoints
          </button>

          {MICRO_WAYPOINT_CATEGORIES.map((category) => {
            const selected = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                data-testid={`waypoint-filter-${category.id}`}
                aria-pressed={selected}
                onClick={() => handleCategoryClick(category.id)}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  selected
                    ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                    : highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#3B5250] hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625]"
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredWaypoints.length === 0 ? (
        <EmptyState
          title="No matching corridor markers"
          description="No offline ATMs, fuel stops, checkposts, dead zones, or hospitals matched your filter."
          icon={<MapPin className="h-5 w-5" strokeWidth={1.75} />}
          action={
            <ActionButton
              variant="secondary"
              data-testid="waypoint-clear-filter-btn"
              onClick={handleClearFilter}
            >
              Clear Waypoint Filter
            </ActionButton>
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="font-mono-num text-xs text-[#3B5250]">
            {`Showing ${filteredWaypoints.length} of ${OFFLINE_MICRO_WAYPOINTS.length} verified field markers`}
          </p>

          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredWaypoints.map((wp) => {
              const badge = getCategoryBadgeMeta(wp);
              return (
                <li key={wp.id} className="min-w-0">
                  <article
                    data-testid={`waypoint-card-${wp.id}`}
                    className={cn(
                      "flex h-full min-w-0 flex-col gap-2.5 rounded-xl border p-3.5 print:border-[#132625] print:bg-[#FFFFFF]",
                      highContrast
                        ? "border-[#132625] bg-[#FFFFFF]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)]",
                      getWaypointRailClass(wp.category, highContrast)
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <span className="mt-0.5">{renderCategoryIcon(wp.category)}</span>
                        <h3 className="min-w-0 font-display text-base font-semibold leading-snug text-[#132625]">
                          {wp.name}
                        </h3>
                      </div>
                      <StatusBadge tone={badge.tone} size="sm">
                        {badge.label}
                      </StatusBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3B5250]">
                      <span className="font-medium text-[#132625]">
                        {wp.corridor}
                      </span>
                      <span className="font-mono-num">
                        {`${wp.elevationM.toLocaleString("en-IN")} m`}
                      </span>
                      <span className="font-mono-num">
                        {`${wp.lat.toFixed(4)} N, ${wp.lng.toFixed(4)} E`}
                      </span>
                    </div>

                    <div
                      className={cn(
                        "space-y-0.5 rounded-lg border px-2.5 py-2 text-xs text-[#3B5250]",
                        highContrast
                          ? "border-[#132625] bg-[#FFFFFF]"
                          : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65"
                      )}
                    >
                      <p>
                        <span className="font-medium text-[#132625]">
                          Hours:{" "}
                        </span>
                        <span>{wp.hoursNote}</span>
                      </p>
                      <p>
                        <span className="font-medium text-[#132625]">
                          Signal:{" "}
                        </span>
                        <span>{wp.networkNote}</span>
                      </p>
                    </div>

                    <p className="text-xs leading-relaxed text-[#3B5250]">
                      {wp.fieldTip}
                    </p>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </EditorialCard>
  );
}
