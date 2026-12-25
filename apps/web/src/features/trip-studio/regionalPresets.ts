import type { TravelerProfile } from "@/api/types";

export interface RegionalCorridorPreset {
  readonly id: string;
  readonly label: string;
  readonly tag: string;
  readonly origin: string;
  readonly destination: string;
  readonly days: number;
  readonly travelers: number;
  readonly budgetInr: number;
  readonly profile: TravelerProfile;
  readonly travelMonth: number;
  readonly departureHour: string;
}

export interface SelectOption<T extends string | number> {
  readonly value: T;
  readonly label: string;
}

export const REGIONAL_CORRIDOR_PRESETS: readonly RegionalCorridorPreset[] = [
  {
    id: "siliguri-darjeeling",
    label: "Siliguri to Darjeeling",
    tag: "Tea Hills & Toy Train",
    origin: "Siliguri",
    destination: "Darjeeling",
    days: 3,
    travelers: 4,
    budgetInr: 18000,
    profile: "Youth",
    travelMonth: 11,
    departureHour: "07:30",
  },
  {
    id: "bagdogra-gangtok",
    label: "Bagdogra to Gangtok",
    tag: "WB-SK Rangpo Corridor",
    origin: "Bagdogra",
    destination: "Gangtok",
    days: 4,
    travelers: 4,
    budgetInr: 32000,
    profile: "Family",
    travelMonth: 10,
    departureHour: "07:00",
  },
  {
    id: "siliguri-mirik",
    label: "Siliguri to Mirik",
    tag: "Weekend Lake Loop",
    origin: "Siliguri",
    destination: "Mirik",
    days: 2,
    travelers: 4,
    budgetInr: 10000,
    profile: "Youth",
    travelMonth: 3,
    departureHour: "08:00",
  },
  {
    id: "njp-kalimpong",
    label: "NJP to Kalimpong",
    tag: "Gentle Altitude Pace",
    origin: "NJP",
    destination: "Kalimpong",
    days: 3,
    travelers: 2,
    budgetInr: 16000,
    profile: "Seniors",
    travelMonth: 4,
    departureHour: "07:00",
  },
  {
    id: "siliguri-lataguri",
    label: "Siliguri to Lataguri",
    tag: "Dooars Forest & Safari",
    origin: "Siliguri",
    destination: "Lataguri",
    days: 3,
    travelers: 4,
    budgetInr: 15000,
    profile: "Family",
    travelMonth: 11,
    departureHour: "08:00",
  },
  {
    id: "gangtok-lachung",
    label: "Gangtok to Lachung",
    tag: "High-Altitude Permit Zone",
    origin: "Gangtok",
    destination: "Lachung",
    days: 4,
    travelers: 4,
    budgetInr: 36000,
    profile: "Youth",
    travelMonth: 5,
    departureHour: "07:00",
  },
] as const;

export const MONTH_OPTIONS: readonly SelectOption<number>[] = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
] as const;

export const DEPARTURE_HOUR_OPTIONS: readonly SelectOption<string>[] = [
  { value: "05:30", label: "05:30 IST" },
  { value: "06:30", label: "06:30 IST" },
  { value: "07:00", label: "07:00 IST" },
  { value: "07:30", label: "07:30 IST" },
  { value: "08:30", label: "08:30 IST" },
  { value: "10:00", label: "10:00 IST" },
  { value: "12:00", label: "12:00 IST" },
  { value: "14:00", label: "14:00 IST" },
  { value: "15:30", label: "15:30 IST" },
  { value: "16:30", label: "16:30 IST" },
] as const;

export const BUDGET_SLIDER_MIN_INR = 2000;
export const BUDGET_SLIDER_MAX_INR = 150000;
export const BUDGET_SLIDER_STEP_INR = 500;
