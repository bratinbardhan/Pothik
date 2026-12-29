import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Hospital,
  Layers,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  haversineDistanceKm,
  resolveOriginHubReference,
  TRAUMA_HOSPITAL_HUBS,
} from "./emergencyDirectory";
import { resolveDestinationElevationM } from "./hillUtilitiesMath";

export interface WellnessCareSectionProps {
  destination?: string;
  maxAltitudeM?: number;
  travelerProfile?: string;
}

interface MedicalChecklistItem {
  readonly id: string;
  readonly label: string;
}

interface MedicalChecklistGroup {
  readonly title: string;
  readonly items: readonly MedicalChecklistItem[];
}

const MEDICAL_GROUPS: readonly MedicalChecklistGroup[] = [
  {
    title: "Motion Comfort & Nausea",
    items: [
      {
        id: "wellness-med-1",
        label: "Doctor-advised motion-relief tablets for winding hill climbs",
      },
      {
        id: "wellness-med-2",
        label: "Ginger candies or plain crackers (avoid heavy meals before hairpin stretches)",
      },
    ],
  },
  {
    title: "Cold Air, Throat & Fever",
    items: [
      {
        id: "wellness-med-3",
        label: "Fever or pain reliever advised by your doctor or pharmacist",
      },
      {
        id: "wellness-med-4",
        label: "Throat lozenges and doctor-advised allergy or cold relief",
      },
      {
        id: "wellness-med-5",
        label: "Digital thermometer for monitoring chills or fever",
      },
    ],
  },
  {
    title: "Hydration & Stomach Care",
    items: [
      {
        id: "wellness-med-6",
        label: "Oral rehydration salts (ORS) and gentle acidity relief",
      },
      {
        id: "wellness-med-7",
        label: "Stomach-upset medication as advised by your doctor",
      },
      {
        id: "wellness-med-8",
        label: "Safe bottled or boiled drinking water in a reusable flask",
      },
    ],
  },
  {
    title: "First Aid, Skin & Prescriptions",
    items: [
      {
        id: "wellness-med-9",
        label: "Adhesive bandages, antiseptic wipes, sterile gauze, and muscle-relief balm",
      },
      {
        id: "wellness-med-10",
        label: "Moisturizer, lip balm, and warm evening layers to prevent wind chill",
      },
      {
        id: "wellness-med-11",
        label: "Extra days of personal prescriptions with printed copies",
      },
      {
        id: "wellness-med-12",
        label: "Health insurance details, accepted photo ID, and local clinic list",
      },
    ],
  },
] as const;

const TOTAL_CHECKLIST_ITEMS = MEDICAL_GROUPS.reduce(
  (sum, group) => sum + group.items.length,
  0
);

export function WellnessCareSection({
  destination = "Darjeeling",
  maxAltitudeM,
  travelerProfile = "Family",
}: WellnessCareSectionProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);

  const [packed, setPacked] = useState<Record<string, boolean>>({});

  const safeDestination = destination.trim() || "Darjeeling";
  const resolvedAltitudeM = useMemo(() => {
    if (
      typeof maxAltitudeM === "number" &&
      Number.isFinite(maxAltitudeM) &&
      maxAltitudeM > 0
    ) {
      return Math.round(maxAltitudeM);
    }
    return resolveDestinationElevationM(safeDestination);
  }, [maxAltitudeM, safeDestination]);

  const isHighAltitude = resolvedAltitudeM >= 2500;
  const isFoothill = resolvedAltitudeM < 500;

  const packedCount = useMemo(
    () => Object.values(packed).filter(Boolean).length,
    [packed]
  );

  const nearbyFacilities = useMemo(() => {
    const hub = resolveOriginHubReference(safeDestination);
    return [...TRAUMA_HOSPITAL_HUBS]
      .map((facility) => ({
        facility,
        distanceKm:
          Math.round(
            haversineDistanceKm(hub.lat, hub.lng, facility.lat, facility.lng) *
              10
          ) / 10,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [safeDestination]);

  const normalizedProfile = travelerProfile.trim() || "Family";
  const isSeniorOrFamily =
    normalizedProfile.toLowerCase().includes("senior") ||
    normalizedProfile.toLowerCase().includes("family");

  const cardSurfaceClass = highContrast
    ? "rounded-2xl border border-[#132625] bg-[#FFFFFF] shadow-none"
    : trailMode
      ? "rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-none"
      : "pothik-card rounded-2xl";

  const plateClass = highContrast
    ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
    : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65";

  const hairlineDividerClass = highContrast
    ? "border-[#132625]"
    : "border-[color:var(--pothik-hairline)]";

  const togglePacked = (id: string): void => {
    setPacked((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <section
      data-testid="wellness-care-section"
      aria-label="Hill travel wellness, altitude pacing, and medical pouch"
      className={cn(
        cardSurfaceClass,
        "min-w-0 max-w-full space-y-5 p-4 sm:p-5 print:break-inside-avoid print:border-[#132625] print:bg-[#FFFFFF] print:shadow-none"
      )}
    >
      <SectionHeader
        as="h2"
        eyebrow="Wellness & First Aid"
        title="Hill Travel Wellness & Medical Pouch"
        subtitle={`Preparedness notes for ${safeDestination} (${resolvedAltitudeM.toLocaleString("en-IN")} m, ${normalizedProfile} pace) across winding hill climbs and sudden temperature drops.`}
        action={
          <StatusBadge
            tone={isHighAltitude ? "advisory" : isFoothill ? "neutral" : "verified"}
            mono
            size="sm"
            icon={
              isHighAltitude ? (
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              )
            }
          >
            {isHighAltitude
              ? `High Altitude · ${resolvedAltitudeM.toLocaleString("en-IN")} m`
              : `${resolvedAltitudeM.toLocaleString("en-IN")} m Corridor`}
          </StatusBadge>
        }
      />

      {/* 2x2 Editorial Wellness Guidance Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article
          className={cn(
            plateClass,
            "min-w-0 space-y-1.5 border-l-[3px] p-4 print:border-[#132625] print:bg-[#FFFFFF]",
            highContrast
              ? "border-l-[#132625]"
              : isHighAltitude
                ? "border-l-[#C97A1B]"
                : "border-l-[#1B5E3F]"
          )}
        >
          <div className="flex items-center gap-2">
            <Layers
              className={cn(
                "h-4 w-4 shrink-0",
                isHighAltitude ? "text-[#9A5B10]" : "text-[#1B5E3F]"
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Altitude &amp; Acclimatization Pace
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#3B5250] sm:text-sm">
            {isHighAltitude ? (
              <>
                Routes around {safeDestination} reach{" "}
                <span className="font-mono-num font-medium text-[#132625]">
                  {`${resolvedAltitudeM.toLocaleString("en-IN")} m`}
                </span>
                . Climb gradually above{" "}
                <span className="font-mono-num font-medium text-[#132625]">
                  2,500 m
                </span>
                , keep Day 1 gentle, and descend promptly if headache, nausea,
                dizziness, or breathlessness worsens.
              </>
            ) : (
              <>
                Keep day-trips gradual when moving from foothill hubs like
                Siliguri toward passes above{" "}
                <span className="font-mono-num font-medium text-[#132625]">
                  2,500 m
                </span>
                . Build a calm morning stop and avoid rushing steep climbs right
                after arrival.
              </>
            )}
          </p>
        </article>

        <article
          className={cn(
            plateClass,
            "min-w-0 space-y-1.5 border-l-[3px] p-4 print:border-[#132625] print:bg-[#FFFFFF]",
            highContrast ? "border-l-[#132625]" : "border-l-[#1B5E3F]"
          )}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Hydration &amp; Cold-Air Care
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#3B5250] sm:text-sm">
            Sip safe bottled or boiled water steadily and carry ORS sachets for
            long ridge drives. Pull on warm wind-resistant layers before sunset so
            sudden chills and dry mountain air do not worsen fatigue or sore
            throats.
          </p>
        </article>

        <article
          className={cn(
            plateClass,
            "min-w-0 space-y-1.5 border-l-[3px] p-4 print:border-[#132625] print:bg-[#FFFFFF]",
            highContrast ? "border-l-[#132625]" : "border-l-[#C97A1B]"
          )}
        >
          <div className="flex items-center gap-2">
            <MapPin
              className="h-4 w-4 shrink-0 text-[#9A5B10]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Winding Mountain Road Comfort
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#3B5250] sm:text-sm">
            Keep meals light before hairpin climbs, look toward the horizon
            rather than phone screens, and keep ginger candies or plain crackers
            within reach. Ask your driver for a brief fresh-air pause whenever
            needed.
          </p>
        </article>

        <article
          className={cn(
            plateClass,
            "min-w-0 space-y-1.5 border-l-[3px] p-4 print:border-[#132625] print:bg-[#FFFFFF]",
            highContrast
              ? "border-l-[#132625]"
              : isSeniorOrFamily
                ? "border-l-[#1B5E3F]"
                : "border-l-[#3B5250]"
          )}
        >
          <div className="flex items-center gap-2">
            <Users
              className="h-4 w-4 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Senior &amp; Family Pacing
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#3B5250] sm:text-sm">
            Allow unhurried tea stops and extra buffer mornings for older adults
            and children. Pack extra days of regular prescriptions with printed
            copies, and confirm lower-floor room access in hilly towns ahead of
            arrival.
          </p>
        </article>
      </div>

      {/* Interactive 12-Item Medical Pouch Checklist */}
      <div
        className={cn(
          "min-w-0 space-y-4 border-t pt-4",
          hairlineDividerClass
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-display text-lg font-semibold text-[#132625]">
              Travel Medical Pouch Checklist
            </h3>
            <p className="text-xs text-[#3B5250]">
              Check off items as you pack your group pouch before leaving weak-signal corridors.
            </p>
          </div>
          <StatusBadge
            tone={packedCount === TOTAL_CHECKLIST_ITEMS ? "verified" : "neutral"}
            mono
            size="sm"
          >
            {`${packedCount} / ${TOTAL_CHECKLIST_ITEMS} packed`}
          </StatusBadge>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {MEDICAL_GROUPS.map((group) => (
            <div
              key={group.title}
              className={cn(
                plateClass,
                "min-w-0 space-y-2 p-3.5 print:border-[#132625] print:bg-[#FFFFFF]"
              )}
            >
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#1B5E3F]">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isChecked = Boolean(packed[item.id]);
                  return (
                    <label
                      key={item.id}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs leading-snug text-[#132625] hover:bg-[#FFFFFF]/80 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1B5E3F] sm:text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePacked(item.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                          isChecked
                            ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                            : highContrast
                              ? "border-[#132625] bg-[#FFFFFF] text-transparent"
                              : "border-[color:var(--pothik-hairline-strong)] bg-[#FFFFFF] text-transparent"
                        )}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                      </span>
                      <span
                        className={cn(
                          "min-w-0 flex-1",
                          isChecked
                            ? "text-[#3B5250] line-through"
                            : "text-[#132625]"
                        )}
                      >
                        {item.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Offline Regional Care Facilities near destination */}
      <div
        className={cn(
          "min-w-0 space-y-3 border-t pt-4",
          hairlineDividerClass
        )}
      >
        <div className="space-y-0.5">
          <h3 className="font-display text-lg font-semibold text-[#132625]">
            {`Nearby Care Facilities around ${safeDestination}`}
          </h3>
          <p className="text-xs text-[#3B5250]">
            Straight-line corridor references stored on-device; open directions when signal is available.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {nearbyFacilities.map(({ facility, distanceKm }) => (
            <div
              key={facility.id}
              className={cn(
                plateClass,
                "flex min-w-0 flex-col justify-between gap-3 p-3.5 print:border-[#132625] print:bg-[#FFFFFF]"
              )}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono-num text-[11px] font-medium text-[#9A5B10]">
                    <Hospital className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    {`~${distanceKm.toFixed(1)} km`}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#3B5250]">
                    {`${facility.elevationM.toLocaleString("en-IN")} m`}
                  </span>
                </div>
                <h4 className="font-display text-sm font-semibold leading-snug text-[#132625]">
                  {facility.name}
                </h4>
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {`${facility.town}, ${facility.state} — ${facility.note}`}
                </p>
              </div>

              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs print:hidden",
                  hairlineDividerClass
                )}
              >
                <span className="font-mono-num text-[11px] text-[#3B5250]">
                  {`${facility.lat.toFixed(3)} N, ${facility.lng.toFixed(3)} E`}
                </span>
                <a
                  href={`https://maps.google.com/?q=${facility.lat},${facility.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 font-medium text-[#1B5E3F] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
                >
                  <span>Directions</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Calm Non-Alarmist Preparedness Note */}
      <div
        role="note"
        className={cn(
          plateClass,
          "flex items-start gap-2.5 border-l-[3px] p-3.5 print:border-[#132625] print:bg-[#FFFFFF]",
          highContrast ? "border-l-[#132625]" : "border-l-[#B83227]"
        )}
      >
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="text-xs leading-relaxed text-[#132625]">
          General mountain travel wellness guidance only — not medical advice.
          Consult a doctor before high-altitude travel if anyone has allergies,
          prescriptions, or heart or lung conditions, and dial{" "}
          <span className="font-mono-num font-semibold">108 / 112</span>{" "}
          immediately for severe altitude symptoms or medical emergencies.
        </p>
      </div>
    </section>
  );
}
