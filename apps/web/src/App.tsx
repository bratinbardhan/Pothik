import {
  Compass,
  FileCheck2,
  Map,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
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
  return (
    <div className={cn("flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-ink safe-pt safe-pb safe-px")}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-12 px-5 py-10 sm:px-8 sm:py-16">
        <header className="space-y-5 border-b border-hairline pb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-emerald-tint px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald" aria-hidden="true" />
            <span className="font-mono-num text-xs font-medium tracking-wide text-emerald">
              V3.0 Travel OS
            </span>
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              Pothik
            </h1>
            <p className="font-sans text-base font-medium text-muted sm:text-lg">
              North Bengal, Dooars &amp; Sikkim
            </p>
          </div>
          <p className="max-w-2xl font-sans text-sm leading-relaxed text-muted">
            Offline-first hill routing, regional safety checks, corridor maps, group planning, and printable field dossiers built for Eastern Himalayan journeys.
          </p>
        </header>

        <section aria-label="Travel OS destinations" className="space-y-4">
          <h2 className="font-sans text-xs font-semibold tracking-wider text-muted uppercase">
            Core Destinations
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DESTINATIONS.map(({ code, name, summary, icon: Icon }) => (
              <li
                key={code}
                className={cn(
                  "flex min-h-[96px] flex-col justify-between rounded-xl border border-hairline bg-parchment/70 p-4",
                )}
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-emerald" strokeWidth={1.75} aria-hidden="true" />
                  <span className="font-mono-num text-[11px] text-muted">{code}</span>
                </div>
                <div className="mt-4 space-y-0.5">
                  <p className="font-serif text-base font-semibold leading-snug text-ink">{name}</p>
                  <p className="font-sans text-xs text-muted">{summary}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex flex-col gap-1 border-t border-hairline pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-sans">Regional Field Foundation</span>
          <span className="font-mono-num">Siliguri 122m to Gurudongmar 5,430m</span>
        </footer>
      </main>
    </div>
  );
}
