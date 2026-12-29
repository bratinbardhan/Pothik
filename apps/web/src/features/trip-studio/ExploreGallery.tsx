import { useMemo, useState } from "react";
import { ArrowUpRight, Compass } from "lucide-react";
import { DestinationTiltCard } from "@/components/crafted/DestinationTiltCard";
import {
  PLACE_PHOTOS,
  type PlacePhotoKey,
  type PlacePhotoTheme,
} from "@/data/placePhotos";
import { triggerLightTick } from "@/design-system/haptics";
import { useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";

export interface ExploreGalleryProps {
  onSelectDestination?: (destinationName: string) => void;
  activeDestination?: string;
  className?: string;
}

type FilterTheme = "all" | PlacePhotoTheme;

interface ExploreFilterOption {
  readonly id: FilterTheme;
  readonly label: string;
}

interface ExplorePlaceMeta {
  readonly title: string;
  readonly storeDestination: string;
  readonly region: string;
  readonly elevationM: number;
  readonly bestMonths: string;
  readonly accessNote: string;
  readonly note: string;
}

const THEME_FILTERS: readonly ExploreFilterOption[] = [
  { id: "all", label: "All" },
  { id: "tea", label: "Tea Hills" },
  { id: "hill", label: "Hill Towns" },
  { id: "forest", label: "Dooars Forest" },
  { id: "gateway", label: "Gateways" },
] as const;

const PLACE_ORDER: readonly PlacePhotoKey[] = [
  "darjeeling",
  "kurseong",
  "mirik",
  "kalimpong",
  "gangtok",
  "pelling",
  "lataguri",
  "dooars",
  "lava",
  "siliguri",
  "bagdogra",
] as const;

const EXPLORE_PLACE_META: Readonly<Record<PlacePhotoKey, ExplorePlaceMeta>> = {
  darjeeling: {
    title: "Darjeeling",
    storeDestination: "Darjeeling",
    region: "Darjeeling Hills",
    elevationM: 2042,
    bestMonths: "Mar-May, Oct-Dec",
    accessNote: "No town permit",
    note: "Tiger Hill sunrises, Chowrasta promenade, tea estates, and heritage rail stops.",
  },
  kurseong: {
    title: "Kurseong",
    storeDestination: "Kurseong",
    region: "Darjeeling Hills",
    elevationM: 1458,
    bestMonths: "Mar-May, Oct-Dec",
    accessNote: "No permit needed",
    note: "Misty tea slopes midway to Darjeeling with Eagle's Crag views and DHR stops.",
  },
  mirik: {
    title: "Mirik",
    storeDestination: "Mirik",
    region: "Darjeeling Hills",
    elevationM: 1495,
    bestMonths: "Mar-Jun, Oct-Dec",
    accessNote: "No permit needed",
    note: "Calm lakeside hill town with Sumendu Lake, pine walks, and orange orchards.",
  },
  kalimpong: {
    title: "Kalimpong",
    storeDestination: "Kalimpong",
    region: "Kalimpong Hills",
    elevationM: 1250,
    bestMonths: "Mar-Jun, Oct-Dec",
    accessNote: "No permit needed",
    note: "Deolo Hill views, flower nurseries, monasteries, and milder winter temperatures.",
  },
  gangtok: {
    title: "Gangtok",
    storeDestination: "Gangtok",
    region: "East Sikkim",
    elevationM: 1650,
    bestMonths: "Mar-Jun, Oct-Dec",
    accessNote: "Permit for day trips",
    note: "Pedestrian MG Marg, Rumtek Monastery, and Rangpo vehicle handoff gateway.",
  },
  pelling: {
    title: "Pelling",
    storeDestination: "Pelling",
    region: "West Sikkim",
    elevationM: 2150,
    bestMonths: "Mar-May, Oct-Dec",
    accessNote: "Handoff at Melli",
    note: "Close Kanchenjunga mornings, Chenrezig Skywalk, and Pemayangtse Monastery ridge.",
  },
  lataguri: {
    title: "Lataguri",
    storeDestination: "Lataguri",
    region: "Dooars Plains",
    elevationM: 105,
    bestMonths: "Oct-May",
    accessNote: "Closed Jun 16-Sep 15",
    note: "Gorumara forest gate with safari counter access and flat highway approach.",
  },
  dooars: {
    title: "Dooars",
    storeDestination: "Lataguri (Dooars)",
    region: "Dooars Plains",
    elevationM: 105,
    bestMonths: "Oct-May",
    accessNote: "Closed Jun 16-Sep 15",
    note: "Chapramari, Gorumara, and Murti riverside belt between tea plains and foothills.",
  },
  lava: {
    title: "Lava",
    storeDestination: "Lava",
    region: "Kalimpong Hills",
    elevationM: 2350,
    bestMonths: "Mar-May, Oct-Dec",
    accessNote: "Park ticket for Neora",
    note: "Pine-forest hamlet with monastery courtyards and Neora Valley trail entry.",
  },
  siliguri: {
    title: "Siliguri",
    storeDestination: "Siliguri",
    region: "Transit Gateway",
    elevationM: 122,
    bestMonths: "Oct-May",
    accessNote: "No permit needed",
    note: "Primary rail and road hub via NJP for Darjeeling, Kalimpong, Dooars, and Sikkim.",
  },
  bagdogra: {
    title: "Bagdogra",
    storeDestination: "Bagdogra",
    region: "Transit Gateway",
    elevationM: 126,
    bestMonths: "Oct-May",
    accessNote: "No permit needed",
    note: "Regional airport ringed by foothill tea estates with fast links to Mirik and Kurseong.",
  },
};

function isCardActive(
  key: PlacePhotoKey,
  meta: ExplorePlaceMeta,
  activeDestination: string
): boolean {
  const normalized = activeDestination.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  if (key === "dooars") {
    return normalized === "lataguri (dooars)" || normalized === "dooars";
  }
  return normalized === meta.storeDestination.toLowerCase();
}

export function ExploreGallery({
  onSelectDestination,
  activeDestination = "",
  className,
}: ExploreGalleryProps) {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const disableMotion = useShouldDisableMotion();

  const [selectedTheme, setSelectedTheme] = useState<FilterTheme>("all");

  const visiblePlaces = useMemo(() => {
    const entries = PLACE_ORDER.map((key) => ({
      key,
      photo: PLACE_PHOTOS[key],
      meta: EXPLORE_PLACE_META[key],
    }));
    if (selectedTheme === "all") {
      return entries;
    }
    return entries.filter((item) => item.photo.theme === selectedTheme);
  }, [selectedTheme]);

  const handleLoadCorridor = (storeDestination: string) => {
    void triggerLightTick();
    if (onSelectDestination) {
      onSelectDestination(storeDestination);
      return;
    }

    useTripStore.getState().setTripParams({ destination: storeDestination });
    const target = document.getElementById("corridor-planner-controls");
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({
        behavior:
          disableMotion || trailMode || reduceMotion || highContrast
            ? "auto"
            : "smooth",
        block: "start",
      });
    }
  };

  return (
    <section
      data-testid="explore-gallery"
      aria-label="Regional destination gallery"
      className={cn("min-w-0 max-w-full space-y-4 print-hidden", className)}
    >
      <div className="flex flex-col gap-3 border-b border-[color:var(--pothik-hairline)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            <Compass
              className="h-3.5 w-3.5 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Regional Atlas
          </p>
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#132625] sm:text-2xl">
            Explore North Bengal &amp; Sikkim
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[#3B5250] sm:text-sm">
            Browse verified hill towns, tea gardens, forest belts, and transit gateways. Pick any spot to load its corridor above.
          </p>
        </div>

        <span className="shrink-0 font-mono-num text-xs text-[#3B5250]">
          {`${visiblePlaces.length} of ${PLACE_ORDER.length} places`}
        </span>
      </div>

      <div
        data-testid="explore-theme-filters"
        role="group"
        aria-label="Filter destinations by landscape"
        className="flex min-w-0 max-w-full items-center gap-2 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:thin]"
      >
        {THEME_FILTERS.map((filter) => {
          const isSelected = selectedTheme === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                void triggerLightTick();
                setSelectedTheme(filter.id);
              }}
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                isSelected
                  ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                  : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] text-[#132625] hover:border-[#1B5E3F]/50 hover:bg-[#F1ECE1]"
              )}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      <div className="grid min-w-0 max-w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePlaces.map(({ key, photo, meta }) => {
          const isActive = isCardActive(key, meta, activeDestination);

          return (
            <DestinationTiltCard
              key={key}
              dataTestId={`explore-card-${key}`}
              title={meta.title}
              subtitle={meta.region}
              imageUrl={photo.url}
              imageAlt={`${meta.title}, ${meta.region}`}
              theme={photo.theme}
              motifLabel={photo.motif}
              badgeText={`${meta.elevationM.toLocaleString("en-IN")} m`}
              isActive={isActive}
              footerSlot={
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono-num text-[11px] text-[#3B5250]">
                    <span>{meta.bestMonths}</span>
                    <span>{meta.accessNote}</span>
                  </div>
                  <button
                    type="button"
                    data-testid={`explore-load-${key}`}
                    onClick={() => handleLoadCorridor(meta.storeDestination)}
                    className={cn(
                      "inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      isActive
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1] text-[#132625] hover:border-[#1B5E3F]/50 hover:bg-[#FFFFFF]"
                    )}
                  >
                    <span>{isActive ? "Active corridor" : "Load corridor"}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              }
            >
              <p className="text-xs leading-relaxed text-[#3B5250]">
                {meta.note}
              </p>
            </DestinationTiltCard>
          );
        })}
      </div>
    </section>
  );
}
