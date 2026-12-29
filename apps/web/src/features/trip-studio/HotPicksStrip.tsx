import { useEffect, useMemo, useState } from "react";
import { Compass } from "lucide-react";
import { pothikApi } from "@/api/client";
import type { HotPickItem } from "@/api/types";
import { DestinationTiltCard } from "@/components/crafted/DestinationTiltCard";
import { getPlacePhotoMeta, PLACE_PHOTOS } from "@/data/placePhotos";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { StatusBadge, type StatusBadgeTone } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";

interface RegionalHotPick {
  readonly slug: string;
  readonly destinationId: string;
  readonly displayName: string;
  readonly storeDestination: string;
  readonly region: string;
  readonly elevationM: number;
  readonly driveHours: number;
  readonly rushLevel: "Low Rush" | "Moderate Rush" | "Peak Window";
  readonly approxPerPersonDayInr: number;
  readonly suggestedDays: number;
  readonly suggestedBudgetInr: number;
  readonly fieldNote: string;
}

const LOCAL_HOT_PICKS: readonly RegionalHotPick[] = [
  {
    slug: "darjeeling",
    destinationId: "darjeeling",
    displayName: "Darjeeling",
    storeDestination: "Darjeeling",
    region: "North Bengal Hills",
    elevationM: 2042,
    driveHours: 3.0,
    rushLevel: "Moderate Rush",
    approxPerPersonDayInr: 2900,
    suggestedDays: 3,
    suggestedBudgetInr: 18000,
    fieldNote: "Tea ridges, heritage rail, and crisp dawn viewpoints.",
  },
  {
    slug: "gangtok",
    destinationId: "gangtok",
    displayName: "Gangtok",
    storeDestination: "Gangtok",
    region: "East Sikkim",
    elevationM: 1650,
    driveHours: 4.5,
    rushLevel: "Moderate Rush",
    approxPerPersonDayInr: 3800,
    suggestedDays: 4,
    suggestedBudgetInr: 32000,
    fieldNote: "Clean hillside capital and Rangpo handoff gateway.",
  },
  {
    slug: "lachung",
    destinationId: "lachung",
    displayName: "Lachung",
    storeDestination: "Lachung",
    region: "North Sikkim",
    elevationM: 2700,
    driveHours: 6.0,
    rushLevel: "Peak Window",
    approxPerPersonDayInr: 4600,
    suggestedDays: 4,
    suggestedBudgetInr: 36000,
    fieldNote: "Alpine valley; carry original non-Aadhaar ID for RAP.",
  },
  {
    slug: "lataguri-dooars",
    destinationId: "lataguri",
    displayName: "Lataguri / Dooars",
    storeDestination: "Lataguri",
    region: "Dooars Foothills",
    elevationM: 105,
    driveHours: 2.2,
    rushLevel: "Low Rush",
    approxPerPersonDayInr: 2400,
    suggestedDays: 3,
    suggestedBudgetInr: 15000,
    fieldNote: "Quiet forest corridor open outside mid-June to mid-Sep.",
  },
  {
    slug: "kalimpong",
    destinationId: "kalimpong",
    displayName: "Kalimpong",
    storeDestination: "Kalimpong",
    region: "North Bengal",
    elevationM: 1250,
    driveHours: 2.8,
    rushLevel: "Low Rush",
    approxPerPersonDayInr: 2700,
    suggestedDays: 3,
    suggestedBudgetInr: 16500,
    fieldNote: "Peaceful ridge town with orchid nurseries and Deolo views.",
  },
  {
    slug: "sandakphu",
    destinationId: "sandakphu",
    displayName: "Sandakphu",
    storeDestination: "Sandakphu",
    region: "Singalila Ridge",
    elevationM: 3636,
    driveHours: 5.5,
    rushLevel: "Peak Window",
    approxPerPersonDayInr: 4200,
    suggestedDays: 4,
    suggestedBudgetInr: 30000,
    fieldNote: "High ridge summit route; allow acclimatization buffer.",
  },
] as const;

function normalizeRushLabel(
  rawRush: string
): "Low Rush" | "Moderate Rush" | "Peak Window" {
  const lower = rawRush.toLowerCase();
  if (lower.includes("low") || lower.includes("calm") || lower.includes("quiet")) {
    return "Low Rush";
  }
  if (lower.includes("high") || lower.includes("peak")) {
    return "Peak Window";
  }
  return "Moderate Rush";
}

function rushTone(rush: RegionalHotPick["rushLevel"]): StatusBadgeTone {
  if (rush === "Low Rush") {
    return "verified";
  }
  if (rush === "Peak Window") {
    return "alert";
  }
  return "advisory";
}

function normalizeMatchKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function hasDirectPhotoKey(destinationName: string): boolean {
  const normalized = destinationName.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PLACE_PHOTOS, normalized);
}

export function HotPicksStrip() {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const setTripParams = useTripStore((state) => state.setTripParams);

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [livePicks, setLivePicks] = useState<readonly HotPickItem[]>([]);

  useEffect(() => {
    if (!isOnline || typeof pothikApi.getHotPicks !== "function") {
      return;
    }

    const controller = new AbortController();
    let active = true;

    void (async () => {
      try {
        const response = await pothikApi.getHotPicks(
          { origin: origin.trim() || "Siliguri" },
          { signal: controller.signal }
        );
        if (
          active &&
          !controller.signal.aborted &&
          response &&
          Array.isArray(response.picks)
        ) {
          setLivePicks(response.picks);
        }
      } catch {
        // Silent local-first fallback: keep bundled regional pulse with zero error noise.
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [isOnline, origin]);

  const picks = useMemo<RegionalHotPick[]>(() => {
    if (livePicks.length === 0) {
      return [...LOCAL_HOT_PICKS];
    }

    const liveByKey = new Map<string, HotPickItem>();
    for (const item of livePicks) {
      if (item.destination_id) {
        liveByKey.set(normalizeMatchKey(item.destination_id), item);
      }
      if (item.destination_name) {
        liveByKey.set(normalizeMatchKey(item.destination_name), item);
      }
    }

    return LOCAL_HOT_PICKS.map((base) => {
      const live =
        liveByKey.get(normalizeMatchKey(base.destinationId)) ??
        liveByKey.get(normalizeMatchKey(base.storeDestination));
      if (!live) {
        return base;
      }

      const liveBudget =
        live.estimated_per_person_day_inr > 0
          ? live.estimated_per_person_day_inr
          : live.approx_per_person_day_inr > 0
            ? live.approx_per_person_day_inr
            : base.approxPerPersonDayInr;

      return {
        ...base,
        rushLevel: live.rush_level
          ? normalizeRushLabel(live.rush_level)
          : base.rushLevel,
        approxPerPersonDayInr: liveBudget,
        driveHours:
          typeof live.drive_hours === "number" && live.drive_hours > 0
            ? live.drive_hours
            : base.driveHours,
        fieldNote:
          live.why_trending && live.why_trending.trim().length > 0
            ? live.why_trending.trim()
            : base.fieldNote,
      };
    });
  }, [livePicks]);

  const handlePlanSpot = (pick: RegionalHotPick) => {
    void triggerLightTick();
    setTripParams({
      destination: pick.storeDestination,
      days: pick.suggestedDays,
      budgetInr: pick.suggestedBudgetInr,
    });
  };

  return (
    <EditorialCard
      as="section"
      tone="parchment"
      padding="md"
      aria-label="Regional Hot Picks"
      data-testid="hot-picks-strip"
      className="min-w-0 max-w-full space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            <Compass
              className="h-3.5 w-3.5 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Hot Picks Pulse
          </p>
          <h2 className="font-serif text-lg font-semibold text-[#132625]">
            Regional Corridors Worth Planning Now
          </h2>
        </div>
        <StatusBadge tone={livePicks.length > 0 ? "verified" : "neutral"} size="sm">
          {livePicks.length > 0 ? "Live Pulse Synced" : "Instant Local Pulse"}
        </StatusBadge>
      </div>

      <div className="flex min-w-0 max-w-full snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
        {picks.map((pick) => {
          const isSelected =
            destination.trim().toLowerCase() ===
            pick.storeDestination.toLowerCase();
          const photoMeta = getPlacePhotoMeta(pick.storeDestination);
          const hasExactPhoto = hasDirectPhotoKey(pick.storeDestination);

          return (
            <div
              key={pick.slug}
              className="flex w-[264px] shrink-0 snap-start sm:w-auto sm:shrink"
            >
              <DestinationTiltCard
                title={pick.displayName}
                subtitle={pick.region}
                imageUrl={photoMeta.url}
                imageAlt={`${pick.displayName}, ${pick.region}`}
                theme={photoMeta.theme}
                motifLabel={hasExactPhoto ? photoMeta.motif : undefined}
                badgeText={`${pick.elevationM.toLocaleString("en-IN")} m · ${pick.driveHours.toFixed(1)} hr`}
                isActive={isSelected}
                className="w-full"
                topRightSlot={
                  <span
                    className={cn(
                      "inline-flex rounded-full",
                      highContrast ? "bg-[#FFFFFF]" : "bg-[#FFFFFF]/95"
                    )}
                  >
                    <StatusBadge
                      tone={rushTone(pick.rushLevel)}
                      size="sm"
                      className="shrink-0 whitespace-nowrap"
                    >
                      {pick.rushLevel}
                    </StatusBadge>
                  </span>
                }
                footerSlot={
                  <div className="flex flex-col gap-2.5">
                    <p className="font-mono-num text-xs font-semibold text-[#132625]">
                      {`${formatDisplayMoney(pick.approxPerPersonDayInr, displayCurrency)} / pax / day`}
                    </p>
                    <button
                      type="button"
                      data-testid={`hot-pick-plan-${pick.slug}`}
                      aria-label={`Plan Hot Pick: ${pick.displayName}`}
                      onClick={() => handlePlanSpot(pick)}
                      className={cn(
                        "inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                        isSelected
                          ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                          : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1] text-[#132625] hover:border-[#1B5E3F]/50 hover:bg-[#FFFFFF]"
                      )}
                    >
                      Plan Spot
                    </button>
                  </div>
                }
              >
                <p className="line-clamp-2 text-xs leading-relaxed text-[#3B5250]">
                  {pick.fieldNote}
                </p>
              </DestinationTiltCard>
            </div>
          );
        })}
      </div>
    </EditorialCard>
  );
}
