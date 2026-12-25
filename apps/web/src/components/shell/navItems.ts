import type { LucideIcon } from "lucide-react";
import { Compass, FileCheck2, Map, ShieldCheck, Users } from "lucide-react";

export type TravelOsDestinationId =
  | "plan"
  | "live"
  | "crew"
  | "permits"
  | "vault";

export interface TravelOsNavItem {
  id: TravelOsDestinationId;
  label: string;
  shortLabel: string;
  to: string;
  subtitle: string;
  icon: LucideIcon;
}

export const TRAVEL_OS_NAV_ITEMS: readonly TravelOsNavItem[] = [
  {
    id: "plan",
    label: "Trip Studio",
    shortLabel: "Plan",
    to: "/plan",
    subtitle: "Vibe, budget, fares & AMS",
    icon: Compass,
  },
  {
    id: "live",
    label: "Live Map",
    shortLabel: "Live Map",
    to: "/live",
    subtitle: "2D/3D corridors & bypasses",
    icon: Map,
  },
  {
    id: "crew",
    label: "Crew Hub",
    shortLabel: "Crew",
    to: "/crew",
    subtitle: "Roster, votes, ledger & UPI",
    icon: Users,
  },
  {
    id: "permits",
    label: "Permit Desk",
    shortLabel: "Permits",
    to: "/permits",
    subtitle: "ILP, RAP, PAP & checkposts",
    icon: FileCheck2,
  },
  {
    id: "vault",
    label: "Offline Vault",
    shortLabel: "Vault",
    to: "/vault",
    subtitle: "Dead-zone capsule & SOS",
    icon: ShieldCheck,
  },
] as const;
