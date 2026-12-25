import { useState } from "react";
import {
  Compass,
  FileCheck2,
  Map,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  ActionButton,
  EditorialCard,
  FeatureErrorBoundary,
  MonoMetric,
  SectionHeader,
  StatusBadge,
} from "@/design-system";
import { cn } from "@/utils/cn";

interface DestinationPreview {
  readonly code: string;
  readonly name: string;
  readonly summary: string;
  readonly icon: LucideIcon;
}

const DESTINATIONS: readonly DestinationPreview[] = [
  { code: "01", name: "Trip Studio", summary: "Planning & feasibility", icon: Compass },
  { code: "02", name: "Live Map Cockpit", summary: "2D & 3D hill corridors", icon: Map },
  { code: "03", name: "Crew Hub", summary: "Shared ledger & votes", icon: Users },
  { code: "04", name: "Permit Desk", summary: "ILP, RAP & checkposts", icon: FileCheck2 },
  { code: "05", name: "Offline Vault", summary: "Capsule, dossier & SOS", icon: ShieldCheck },
];

export default function App() {
  const [showScope, setShowScope] = useState(false);

  return (
    <div
      className={cn(
        "flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-ink safe-pt safe-pb safe-px"
      )}
    >
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10 px-5 py-8 sm:px-8 sm:py-14">
        <header className="border-b border-hairline pb-7">
          <SectionHeader
            as="h1"
            eyebrow="North Bengal, Dooars & Sikkim"
            title="Pothik"
            subtitle="Offline-first hill routing, regional safety checks, corridor maps, group planning, and printable field dossiers built for Eastern Himalayan journeys."
            action={
              <StatusBadge
                tone="verified"
                mono
                size="md"
                icon={<span className="h-1.5 w-1.5 rounded-full bg-[#1B5E3F]" />}
              >
                V3.0 Travel OS
              </StatusBadge>
            }
          />
        </header>

        <FeatureErrorBoundary
          featureName="Travel OS Overview"
          fallbackMode="generic"
        >
          <div className="space-y-8">
            <EditorialCard tone="canvas" padding="md" aria-label="Regional baseline">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <MonoMetric
                  label="Gateway Elevation"
                  value={122}
                  unit="m"
                  hint="Siliguri / NJP"
                  size="md"
                />
                <MonoMetric
                  label="High Pass Ceiling"
                  value="5,430"
                  unit="m"
                  hint="Gurudongmar"
                  tone="advisory"
                  size="md"
                />
                <MonoMetric
                  label="Core Destinations"
                  value="05"
                  hint="Offline ready"
                  tone="verified"
                  size="md"
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            </EditorialCard>

            <section aria-label="Travel OS destinations" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SectionHeader
                  as="h2"
                  title="Core Destinations"
                  subtitle="Planned views across the regional companion."
                  className="flex-1"
                />
                <ActionButton
                  variant="secondary"
                  aria-expanded={showScope}
                  aria-controls="regional-scope-note"
                  onClick={() => setShowScope((prev) => !prev)}
                >
                  {showScope ? "Hide Corridor Scope" : "Corridor Scope"}
                </ActionButton>
              </div>

              {showScope ? (
                <EditorialCard
                  id="regional-scope-note"
                  tone="emerald"
                  padding="md"
                  aria-label="Corridor scope details"
                >
                  <p className="text-sm leading-relaxed text-ink">
                    Covers Siliguri, Bagdogra, NJP, Darjeeling, Kurseong, Mirik, Kalimpong, Lava, Dooars, Gangtok, Pelling, Lachung, Lachen, Nathula, and Sandakphu—including Rangpo and Melli vehicle handoff rules and seasonal dusk guidance.
                  </p>
                </EditorialCard>
              ) : null}

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {DESTINATIONS.map(({ code, name, summary, icon: Icon }) => (
                  <li key={code}>
                    <EditorialCard
                      as="div"
                      tone="parchment"
                      padding="sm"
                      interactive
                      className="flex h-full min-h-[108px] flex-col justify-between"
                    >
                      <div className="flex items-center justify-between">
                        <Icon
                          className="h-4 w-4 text-emerald"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <StatusBadge tone="neutral" mono size="sm">
                          {code}
                        </StatusBadge>
                      </div>
                      <div className="mt-4 space-y-0.5">
                        <p className="font-serif text-base font-semibold leading-snug text-ink">
                          {name}
                        </p>
                        <p className="font-sans text-xs text-muted">{summary}</p>
                      </div>
                    </EditorialCard>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </FeatureErrorBoundary>

        <footer className="flex flex-col gap-1 border-t border-hairline pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-sans">Regional Field Foundation</span>
          <span className="font-mono-num">
            Siliguri 122m to Gurudongmar 5,430m
          </span>
        </footer>
      </main>
    </div>
  );
}
