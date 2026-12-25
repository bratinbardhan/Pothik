import { ArrowRight, CloudRain, HardDriveDownload, Map } from "lucide-react";
import { EditorialCard } from "@/design-system/EditorialCard";
import { TopographicContourBg } from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";

export default function LiveCockpitRoute() {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const activeCorridorId = useTripStore((state) => state.activeCorridorId);
  const trailMode = usePreferencesStore((state) => state.trailMode);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SectionHeader
        as="h1"
        eyebrow="02 · Live Map Cockpit"
        title="Corridor Map & Weather Advisories"
        subtitle="Full-bleed 2D street, topographic, and optional 3D hill terrain views with human-confirmed bypass overlays."
        action={
          <StatusBadge
            tone={trailMode ? "advisory" : "neutral"}
            size="md"
          >
            {trailMode ? "Trail Mode · 2D Only" : "2D / 3D Ready"}
          </StatusBadge>
        }
      />

      <EditorialCard
        tone="parchment"
        padding="lg"
        aria-label="Corridor map stage"
        className="relative flex min-h-[280px] flex-col items-center justify-center overflow-hidden text-center sm:min-h-[340px]"
      >
        <TopographicContourBg />

        <div className="relative z-10 mx-auto flex max-w-md flex-col items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#132625]/15 bg-[#FBF9F4] text-[#1B5E3F]"
            aria-hidden="true"
          >
            <Map className="h-5 w-5" strokeWidth={1.75} />
          </div>

          <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#132625]/15 bg-[#FBF9F4] px-3 py-1 text-xs font-medium text-[#132625]">
            <span className="truncate">{origin}</span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="truncate">{destination}</span>
          </div>

          <h2 className="font-serif text-xl font-semibold text-[#132625]">
            Interactive map canvas connects here
          </h2>
          <p className="text-sm leading-relaxed text-[#3B5250]">
            {activeCorridorId
              ? `Selected corridor ${activeCorridorId} is queued for live polyline rendering, elevation markers, and landslide bypass comparison.`
              : "Road-snapped hill routes, Rohini and Peshok alternates, and offline area packs will mount directly inside this static viewport frame."}
          </p>
          {trailMode ? (
            <p className="text-xs font-medium text-[#9A5B10]">
              Battery-Saver Trail Mode keeps this view lightweight in 2D.
            </p>
          ) : null}
        </div>
      </EditorialCard>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <EditorialCard as="article" tone="canvas" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <CloudRain className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#132625]">
              Human-Confirmed Bypass Previews
            </h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Heavy rain, dense fog, or dusk-delay warnings will preview primary versus alternate roads side by side before you approve any switch.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="canvas" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <HardDriveDownload className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#132625]">
              Bounded Offline Map Coverage
            </h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Save focused corridor map areas ahead of cellular dead zones along Sevoke, Teesta Gorge, and North Sikkim valleys.
          </p>
        </EditorialCard>
      </div>
    </div>
  );
}
