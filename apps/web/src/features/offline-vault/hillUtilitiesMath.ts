import type { TravelerProfile } from "@/api/types";

export type HillSeasonTag =
  | "Winter Cold"
  | "Spring / Autumn Crisp"
  | "Monsoon Rain"
  | "Summer Mild";

export type HillColdTier = "mild" | "chilly" | "freezing";

export interface HillLayeringInput {
  destination: string;
  travelMonth: number;
  profile: TravelerProfile;
}

export interface HillLayeringPlan {
  readonly destination: string;
  readonly elevationM: number;
  readonly travelMonth: number;
  readonly seasonTag: HillSeasonTag;
  readonly dayTempC: number;
  readonly nightTempC: number;
  readonly coldTier: HillColdTier;
  readonly essentials: string[];
}

interface ElevationReference {
  readonly aliases: readonly string[];
  readonly elevationM: number;
}

const REFERENCE_BASE_ELEVATION_M = 122;
const DEFAULT_HILL_ELEVATION_M = 1650;
const LAPSE_RATE_C_PER_KM = 6.5;

const REGIONAL_ELEVATIONS: readonly ElevationReference[] = [
  { aliases: ["gurudongmar"], elevationM: 5430 },
  { aliases: ["nathula", "nathu la"], elevationM: 4310 },
  { aliases: ["sandakphu"], elevationM: 3636 },
  { aliases: ["yumthang"], elevationM: 3564 },
  { aliases: ["lachen"], elevationM: 2750 },
  { aliases: ["lachung"], elevationM: 2700 },
  { aliases: ["pelling"], elevationM: 2150 },
  { aliases: ["lava", "rishyap", "rishop"], elevationM: 2100 },
  { aliases: ["darjeeling", "ghoom", "tiger hill"], elevationM: 2042 },
  { aliases: ["namchi", "ravangla"], elevationM: 1675 },
  { aliases: ["gangtok", "mg marg"], elevationM: 1650 },
  { aliases: ["mirik", "sumendu"], elevationM: 1495 },
  { aliases: ["kurseong"], elevationM: 1458 },
  { aliases: ["kalimpong", "deolo"], elevationM: 1247 },
  { aliases: ["bagdogra", "ixb"], elevationM: 126 },
  { aliases: ["siliguri", "njp", "new jalpaiguri"], elevationM: 122 },
  { aliases: ["lataguri", "dooars", "gorumara", "chalsa"], elevationM: 110 },
] as const;

interface SeasonBaseProfile {
  readonly seasonTag: HillSeasonTag;
  readonly dayBaseC: number;
  readonly nightBaseC: number;
}

function resolveSeasonBase(month: number): SeasonBaseProfile {
  const clamped = Math.min(12, Math.max(1, Math.round(month)));
  if (clamped === 12 || clamped <= 2) {
    return { seasonTag: "Winter Cold", dayBaseC: 23, nightBaseC: 11 };
  }
  if (clamped >= 6 && clamped <= 9) {
    return { seasonTag: "Monsoon Rain", dayBaseC: 30, nightBaseC: 24 };
  }
  if (clamped === 10 || clamped === 11) {
    return { seasonTag: "Spring / Autumn Crisp", dayBaseC: 27, nightBaseC: 16 };
  }
  return { seasonTag: "Summer Mild", dayBaseC: 31, nightBaseC: 20 };
}

export function resolveDestinationElevationM(destination: string): number {
  const cleaned = destination
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const padded = ` ${cleaned} `;

  for (const ref of REGIONAL_ELEVATIONS) {
    for (const alias of ref.aliases) {
      if (cleaned === alias || padded.includes(` ${alias} `)) {
        return ref.elevationM;
      }
    }
  }
  return DEFAULT_HILL_ELEVATION_M;
}

export function computeHillLayeringPlan(
  input: HillLayeringInput
): HillLayeringPlan {
  const destination = input.destination.trim() || "Darjeeling";
  const travelMonth = Number.isFinite(input.travelMonth)
    ? Math.min(12, Math.max(1, Math.round(input.travelMonth)))
    : 11;
  const elevationM = resolveDestinationElevationM(destination);
  const season = resolveSeasonBase(travelMonth);

  const altitudeDeltaKm = Math.max(
    0,
    (elevationM - REFERENCE_BASE_ELEVATION_M) / 1000
  );
  const coolingC = altitudeDeltaKm * LAPSE_RATE_C_PER_KM;

  const dayTempC = Math.round(season.dayBaseC - coolingC);
  const nightTempC = Math.round(season.nightBaseC - coolingC);

  const coldTier: HillColdTier =
    nightTempC <= 4 ? "freezing" : nightTempC <= 13 ? "chilly" : "mild";

  const essentials: string[] = [];

  if (coldTier === "freezing") {
    essentials.push("Thermal base layers (top and bottom)");
    essentials.push("Insulated down jacket, woollen beanie, and gloves");
  } else if (coldTier === "chilly") {
    essentials.push("Layered fleece jacket and wind-resistant shell");
    essentials.push("Warm socks and light woollen cap for evenings");
  } else {
    essentials.push("Breathable daytime layers and light evening cardigan");
  }

  if (season.seasonTag === "Monsoon Rain") {
    essentials.push("Waterproof rain poncho and backpack cover");
    essentials.push("Quick-dry grip shoes for wet hill steps");
  }

  if (elevationM >= 2500) {
    essentials.push(
      "Electrolyte sachets, warm flask, and slow ascent pacing above 2,500 m"
    );
  }

  if (input.profile === "Seniors") {
    essentials.push("Non-slip walking poles and warm knee sleeves");
  } else if (input.profile === "Family") {
    essentials.push("Basic motion-relief kit and spare warm socks for children");
  }

  essentials.push("Small-denomination INR cash for weak-signal hill stands");
  essentials.push("Power bank and offline charging cable");

  return {
    destination,
    elevationM,
    travelMonth,
    seasonTag: season.seasonTag,
    dayTempC,
    nightTempC,
    coldTier,
    essentials: essentials.slice(0, 7),
  };
}

export function metersToFeet(meters: number): number {
  if (!Number.isFinite(meters)) {
    return 0;
  }
  return Math.round(meters * 3.28084);
}

export function feetToMeters(feet: number): number {
  if (!Number.isFinite(feet)) {
    return 0;
  }
  return Math.round(feet / 3.28084);
}

export function celsiusToFahrenheit(celsius: number): number {
  if (!Number.isFinite(celsius)) {
    return 0;
  }
  return Math.round(((celsius * 9) / 5 + 32) * 10) / 10;
}

export function fahrenheitToCelsius(fahrenheit: number): number {
  if (!Number.isFinite(fahrenheit)) {
    return 0;
  }
  return Math.round((((fahrenheit - 32) * 5) / 9) * 10) / 10;
}
