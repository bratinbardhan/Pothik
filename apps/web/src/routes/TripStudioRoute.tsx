import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Car, Mountain, ShieldCheck } from "lucide-react";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import { formatDisplayMoney } from "@/utils/money";

const MONTH_LABELS: readonly string[] = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function TripStudioRoute() {
  const [searchParams] = useSearchParams();
  const searchKey = searchParams.toString();

  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const profile = useTripStore((state) => state.profile);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const hydrateFromUrlSearch = useTripStore(
    (state) => state.hydrateFromUrlSearch
  );

  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);

  useEffect(() => {
    if (searchKey.length > 0) {
      hydrateFromUrlSearch(searchKey);
    }
  }, [searchKey, hydrateFromUrlSearch]);

  const monthLabel = MONTH_LABELS[travelMonth - 1] ?? "November";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SectionHeader
        as="h1"
        eyebrow="01 · Trip Studio"
        title="Plan Your Hill Corridor"
        subtitle="Set your origin, budget ceiling, travel month, and pacing profile before reviewing regional safety checks and day schedules."
        action={
          <StatusBadge tone="neutral" mono size="md">
            {monthLabel}
          </StatusBadge>
        }
      />

      <EditorialCard tone="canvas" padding="md" aria-label="Active trip brief">
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#132625]/12 pb-3">
          <div className="flex min-w-0 items-center gap-2 font-serif text-lg font-semibold text-[#132625]">
            <span className="truncate">{origin}</span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="truncate">{destination}</span>
          </div>
          <span className="font-mono-num text-xs text-[#3B5250]">
            Depart {departureHour} IST
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MonoMetric
            label="Duration"
            value={days}
            unit={days === 1 ? "day" : "days"}
            hint="Day-locked planning"
            size="md"
          />
          <MonoMetric
            label="Travelers"
            value={travelers}
            unit="pax"
            hint="Scales cab & stays"
            size="md"
          />
          <MonoMetric
            label="Budget Ceiling"
            value={formatDisplayMoney(budgetInr, displayCurrency)}
            hint="Strict planning cap"
            tone="verified"
            size="md"
          />
          <MonoMetric
            label="Traveler Profile"
            value={profile}
            hint="Sets hill drive limits"
            size="md"
          />
        </div>
      </EditorialCard>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center justify-between gap-2">
            <ShieldCheck
              className="h-4 w-4 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <StatusBadge tone="verified" size="sm">
              Next
            </StatusBadge>
          </div>
          <h2 className="mt-3 font-serif text-base font-semibold text-[#132625]">
            Live Feasibility Check
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
            Checks winter dusk cutoffs, border handoff buffers, and age-paced daily driving limits as you adjust trip inputs.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center justify-between gap-2">
            <Car
              className="h-4 w-4 text-[#9A5B10]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <StatusBadge tone="advisory" size="sm">
              Benchmarks
            </StatusBadge>
          </div>
          <h2 className="mt-3 font-serif text-base font-semibold text-[#132625]">
            Syndicate &amp; Cab Fares
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
            Compares shared Sumo seats against reserved hatchbacks and SUVs with Rangpo border handoff splits.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center justify-between gap-2">
            <Mountain
              className="h-4 w-4 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <StatusBadge tone="neutral" size="sm">
              Altitude
            </StatusBadge>
          </div>
          <h2 className="mt-3 font-serif text-base font-semibold text-[#132625]">
            Elevation &amp; AMS Guard
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
            Maps ascent profiles from Siliguri plains to high Sikkim passes, flagging steep sleep-altitude jumps and night cold drops.
          </p>
        </EditorialCard>
      </div>
    </div>
  );
}
