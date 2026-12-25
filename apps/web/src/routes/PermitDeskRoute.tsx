import { CalendarClock, FileCheck2, Repeat } from "lucide-react";
import { EditorialCard } from "@/design-system/EditorialCard";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useTripStore } from "@/store/useTripStore";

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

export default function PermitDeskRoute() {
  const destination = useTripStore((state) => state.destination);
  const travelers = useTripStore((state) => state.travelers);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const monthLabel = MONTH_LABELS[travelMonth - 1] ?? "November";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SectionHeader
        as="h1"
        eyebrow="04 · Permit & Checkpost Desk"
        title="Sikkim & Dooars Compliance"
        subtitle="Verify protected-area permits, non-Aadhaar ID requirements, weekly pass closures, and WB-to-SK border taxi handoffs."
        action={
          <StatusBadge tone="advisory" size="md">
            Rangpo / Melli Ready
          </StatusBadge>
        }
      />

      <EditorialCard
        tone="canvas"
        padding="md"
        aria-label="Current permit screening context"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MonoMetric
            label="Active Destination"
            value={destination}
            hint="Permit eligibility scope"
            size="md"
          />
          <MonoMetric
            label="Travelers"
            value={travelers}
            unit="pax"
            hint="Individual IDs required"
            size="md"
          />
          <MonoMetric
            label="Travel Month"
            value={monthLabel}
            hint="Checks seasonal closures"
            size="md"
          />
        </div>
      </EditorialCard>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <FileCheck2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Document Checklists
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Prepare Voter ID, Passport, or Driving License plus passport photos. Aadhaar alone is not accepted for Sikkim border permits.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#9A5B10]">
            <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Closure Windows
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Submit Sikkim passes 24 to 48 hours ahead, avoid Monday and Tuesday closures at Nathula, and watch monsoon gate dates in Dooars.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <Repeat className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Border Handoffs
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Reserve a 45-minute buffer at Rangpo and Melli checkposts when switching between West Bengal and Sikkim commercial vehicles.
          </p>
        </EditorialCard>
      </div>
    </div>
  );
}
