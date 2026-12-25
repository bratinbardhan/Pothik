import type { CorridorOption, RoutePlanResponse } from "@/api/types";

export type MapLayerMode = "street" | "topo";

export type WaypointCategory =
  | "checkpost"
  | "hospital"
  | "atm"
  | "fuel"
  | "dead_zone";

export interface LatLngTuple {
  lat: number;
  lng: number;
}

export interface NormalizedCorridor {
  id: string;
  name: string;
  summary: string;
  distanceKm: number;
  durationMinutes: number;
  riskLevel: "low" | "moderate" | "high";
  isPrimary: boolean;
  isBlocked: boolean;
  borderHandoffHub: string | null;
  points: [number, number][];
}

export interface CockpitWaypoint {
  id: string;
  name: string;
  category: WaypointCategory;
  lat: number;
  lng: number;
  elevationM: number;
  networkNote: string;
  fieldTip: string;
}

export interface TileLayerConfig {
  readonly url: string;
  readonly maxZoom: number;
  readonly attribution: string;
  readonly label: string;
}

export interface WaypointCategoryMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly color: string;
}

export const TILE_LAYER_CONFIG: Record<MapLayerMode, TileLayerConfig> = {
  street: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxZoom: 18,
    attribution: "Map data © OpenStreetMap contributors",
    label: "Street",
  },
  topo: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    maxZoom: 17,
    attribution:
      "Map data © OpenStreetMap contributors, SRTM | Style © OpenTopoMap",
    label: "Terrain Topo",
  },
};

export const WAYPOINT_CATEGORY_ORDER: readonly WaypointCategory[] = [
  "checkpost",
  "hospital",
  "atm",
  "fuel",
  "dead_zone",
] as const;

export const DEFAULT_ACTIVE_WAYPOINT_CATEGORIES: readonly WaypointCategory[] = [
  "checkpost",
  "hospital",
  "dead_zone",
] as const;

export const WAYPOINT_CATEGORY_META: Record<
  WaypointCategory,
  WaypointCategoryMeta
> = {
  checkpost: {
    label: "Checkposts",
    shortLabel: "Checkpost",
    color: "#C97A1B",
  },
  hospital: {
    label: "Hospitals",
    shortLabel: "Hospital",
    color: "#1B5E3F",
  },
  atm: {
    label: "ATMs",
    shortLabel: "ATM",
    color: "#C97A1B",
  },
  fuel: {
    label: "Fuel",
    shortLabel: "Fuel",
    color: "#C97A1B",
  },
  dead_zone: {
    label: "Dead Zones",
    shortLabel: "Dead Zone",
    color: "#B83227",
  },
};

export const DEFAULT_CORRIDOR_BOUNDS: [[number, number], [number, number]] = [
  [26.68, 88.12],
  [27.42, 88.78],
];

/** Verified regional coordinates aligned with backend/route_engine.py & north_bengal_seed.json */
export const REGIONAL_HUB_COORDS: Record<string, [number, number]> = {
  siliguri: [26.7271, 88.3953],
  bagdogra: [26.6812, 88.3286],
  njp: [26.686, 88.4426],
  kurseong: [26.8821, 88.2789],
  mirik: [26.8855, 88.1872],
  darjeeling: [27.041, 88.2663],
  kalimpong: [27.0594, 88.4695],
  lava: [27.0872, 88.6619],
  lataguri: [26.7061, 88.7654],
  rangpo: [27.1756, 88.5318],
  melli: [27.092, 88.458],
  gangtok: [27.3314, 88.6138],
  pelling: [27.3198, 88.24],
  namchi: [27.1667, 88.3639],
  lachung: [27.6891, 88.743],
  lachen: [27.7167, 88.5577],
  nathula: [27.3866, 88.8309],
  sandakphu: [27.105, 88.0017],
};

/** Offline safety waypoints mirrored directly from backend/data/corridor_waypoints.json */
export const REGIONAL_COCKPIT_WAYPOINTS: readonly CockpitWaypoint[] = [
  {
    id: "chk_rangpo",
    name: "Rangpo Checkpost (WB-SK Border)",
    category: "checkpost",
    lat: 27.1756,
    lng: 88.5318,
    elevationM: 325,
    networkNote: "Reliable 4G voice and data on both banks.",
    fieldTip:
      "Primary WB-to-SK commercial taxi handoff and Foreign National ILP stamping desk; allow 45 minutes in peak season.",
  },
  {
    id: "chk_melli",
    name: "Melli Checkpost (WB-SK Border)",
    category: "checkpost",
    lat: 27.092,
    lng: 88.458,
    elevationM: 240,
    networkNote: "Moderate 4G signal; occasional dips in valley rain.",
    fieldTip:
      "Primary state gate for Pelling, Jorethang, and Namchi with mandatory WB-to-SK commercial vehicle transfer.",
  },
  {
    id: "chk_chungthang",
    name: "Chungthang Checkpost",
    category: "checkpost",
    lat: 27.6042,
    lng: 88.6472,
    elevationM: 1790,
    networkNote: "Patchy BSNL/Jio; data fails frequently after storms.",
    fieldTip:
      "Fork town splitting North Sikkim permits toward Lachen and Lachung; keep printed permit copies handy.",
  },
  {
    id: "chk_manebhanjan",
    name: "Manebhanjan Forest Gate & Checkpost",
    category: "checkpost",
    lat: 26.9885,
    lng: 88.12,
    elevationM: 1928,
    networkNote: "Weak ridge signal; download offline maps before departure.",
    fieldTip:
      "Entry counter for Singalila National Park permits, mandatory guide slips, and 4x4 Land Rover bookings.",
  },
  {
    id: "chk_sevoke_coronation",
    name: "Sevoke Coronation Bridge Junction",
    category: "checkpost",
    lat: 26.8992,
    lng: 88.4728,
    elevationM: 162,
    networkNote: "Strong 4G signal before entering Teesta Gorge.",
    fieldTip:
      "Final reliable check for NH10 landslide closures before turning toward Teesta/Gangtok or Dooars.",
  },
  {
    id: "hosp_nbmch_siliguri",
    name: "North Bengal Medical College & Hospital",
    category: "hospital",
    lat: 26.6878,
    lng: 88.3935,
    elevationM: 122,
    networkNote: "Strong 4G/5G coverage.",
    fieldTip:
      "Major tertiary referral hospital near Siliguri and Matigara serving all North Bengal and Sikkim corridors.",
  },
  {
    id: "hosp_darjeeling_eden",
    name: "Darjeeling Eden District Hospital",
    category: "hospital",
    lat: 27.0442,
    lng: 88.2635,
    elevationM: 2042,
    networkNote: "Stable 4G coverage inside town.",
    fieldTip:
      "District hospital near Chowk Bazaar for acute hill emergencies and oxygen stabilization.",
  },
  {
    id: "hosp_stnm_gangtok",
    name: "STNM Hospital (Sochakgang, Gangtok)",
    category: "hospital",
    lat: 27.3452,
    lng: 88.6185,
    elevationM: 1650,
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Primary state referral hospital in East Sikkim (03592-202049); essential fallback for high-altitude evacuations.",
  },
  {
    id: "hosp_kalimpong_district",
    name: "Kalimpong District Hospital",
    category: "hospital",
    lat: 27.0622,
    lng: 88.467,
    elevationM: 1250,
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Main hill hospital above Damber Chowk supporting NH10 and Lava-Rishyap bypass travelers.",
  },
  {
    id: "hosp_kurseong_sdh",
    name: "Kurseong Sub-Divisional Hospital",
    category: "hospital",
    lat: 26.881,
    lng: 88.2805,
    elevationM: 1458,
    networkNote: "Moderate 4G signal; fog can soften reception.",
    fieldTip:
      "Mid-corridor trauma and first-aid stop along NH110 between Siliguri and Darjeeling (0354-2344222).",
  },
  {
    id: "hosp_malbazar_ssh",
    name: "Malbazar Super Speciality Hospital",
    category: "hospital",
    lat: 26.8712,
    lng: 88.7381,
    elevationM: 135,
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Closest multi-specialty emergency hospital serving Chalsa, Lataguri, Gorumara, and Gorubathan foothills.",
  },
  {
    id: "atm_siliguri_junction",
    name: "Siliguri Sevoke Road & Junction ATM Hub",
    category: "atm",
    lat: 26.7278,
    lng: 88.4235,
    elevationM: 122,
    networkNote: "Strong 4G/5G coverage.",
    fieldTip:
      "Withdraw small INR notes (100 / 200 / 500) before ascending hills where UPI fails.",
  },
  {
    id: "atm_rangpo_bazaar",
    name: "Rangpo Bazaar ATM",
    category: "atm",
    lat: 27.1768,
    lng: 88.5305,
    elevationM: 325,
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Useful cash stop during the WB-SK cab handoff before heading up toward Singtam and Gangtok.",
  },
  {
    id: "atm_gangtok_mg_marg",
    name: "Gangtok MG Marg ATM Cluster",
    category: "atm",
    lat: 27.329,
    lng: 88.613,
    elevationM: 1650,
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Withdraw full cash buffer for permit extensions and North Sikkim homestays before leaving Gangtok.",
  },
  {
    id: "atm_mangan_bazaar",
    name: "Mangan Bazaar ATM",
    category: "atm",
    lat: 27.5094,
    lng: 88.5322,
    elevationM: 1220,
    networkNote: "Moderate 4G signal; degrades further north.",
    fieldTip:
      "Last reliable ATM before Chungthang, Lachen, Lachung, and Gurudongmar Valley stretches.",
  },
  {
    id: "atm_kalimpong_main",
    name: "Kalimpong Main Road ATM Hub",
    category: "atm",
    lat: 27.0589,
    lng: 88.4694,
    elevationM: 1250,
    networkNote: "Reliable 4G signal.",
    fieldTip:
      "Stock up on cash before continuing to Pedong, Lava, Rishyap, or Reshi where ATMs are scarce.",
  },
  {
    id: "atm_darjeeling_chowrasta",
    name: "Darjeeling Chowrasta / Mall Road ATM",
    category: "atm",
    lat: 27.0416,
    lng: 88.2672,
    elevationM: 2042,
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Last wide ATM choice before heading toward Manebhanjan, Sandakphu, or quiet tea-garden homestays.",
  },
  {
    id: "atm_lataguri_bazaar",
    name: "Lataguri Bazaar ATM",
    category: "atm",
    lat: 26.7065,
    lng: 88.7658,
    elevationM: 105,
    networkNote: "Moderate 4G signal.",
    fieldTip:
      "Handy for cash safari fees and guide tips near Gorumara Nature Interpretation Centre.",
  },
  {
    id: "fuel_sevoke_road_iocl",
    name: "Sevoke Road Fuel Station (Siliguri)",
    category: "fuel",
    lat: 26.746,
    lng: 88.4365,
    elevationM: 124,
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Top up tanks before entering NH10 or Dooars forest stretches to skip hillside queue times.",
  },
  {
    id: "fuel_rangpo_bpcl",
    name: "Rangpo Fuel Station",
    category: "fuel",
    lat: 27.1815,
    lng: 88.5312,
    elevationM: 340,
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Convenient top-up immediately inside Sikkim after clearing Rangpo checkpost.",
  },
  {
    id: "fuel_ghoom_jorebunglow",
    name: "Ghoom / Jorebunglow Fuel Station",
    category: "fuel",
    lat: 27.011,
    lng: 88.245,
    elevationM: 2258,
    networkNote: "Moderate 4G signal; misty evenings.",
    fieldTip:
      "Key ridge fuel stop serving Darjeeling, Peshok detour, and Mirik-Sukhiapokhri approaches.",
  },
  {
    id: "fuel_kalimpong_10th_mile",
    name: "Kalimpong 10th Mile Fuel Station",
    category: "fuel",
    lat: 27.0642,
    lng: 88.472,
    elevationM: 1245,
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Refuel before taking the Pedong-Reshi or Lava-Gorubathan bypass roads.",
  },
  {
    id: "fuel_chalsa_lataguri",
    name: "Chalsa / Lataguri Fuel Station",
    category: "fuel",
    lat: 26.8685,
    lng: 88.786,
    elevationM: 148,
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Refuel before entering Chapramari, Murti, or the eastern Gorubathan climb toward Lava.",
  },
  {
    id: "fuel_chungthang_warning",
    name: "Chungthang Fuel Warning Point",
    category: "fuel",
    lat: 27.6065,
    lng: 88.6458,
    elevationM: 1790,
    networkNote: "Weak signal; intermittent outage.",
    fieldTip:
      "Do not count on stock above Mangan; keep tanks completely full leaving Gangtok or Mangan.",
  },
  {
    id: "dz_teesta_gorge",
    name: "Teesta Gorge NH10 Dead Zone",
    category: "dead_zone",
    lat: 26.948,
    lng: 88.451,
    elevationM: 210,
    networkNote: "Extended 4G/data blackout along steep river canyon bends.",
    fieldTip:
      "Save your corridor details before Sevoke; dial 112 for emergency roaming if stranded.",
  },
  {
    id: "dz_kurseong_sonada",
    name: "Kurseong-Sonada Fog Pocket",
    category: "dead_zone",
    lat: 26.9585,
    lng: 88.268,
    elevationM: 1950,
    networkNote: "Intermittent data drops along shaded hairpin forests.",
    fieldTip:
      "Keep headlights on low beam and rely on cached route guidance between Kurseong and Ghoom.",
  },
  {
    id: "dz_lava_rishyap_ridge",
    name: "Lava-Rishyap Forest Ridge Dead Zone",
    category: "dead_zone",
    lat: 27.098,
    lng: 88.656,
    elevationM: 2300,
    networkNote: "No reliable data; sparse voice on upper ridges only.",
    fieldTip:
      "Share homestay address and arrival window before leaving Kalimpong or Gorubathan.",
  },
  {
    id: "dz_chungthang_lachen",
    name: "Chungthang-Lachen Gorge Dead Zone",
    category: "dead_zone",
    lat: 27.674,
    lng: 88.602,
    elevationM: 2350,
    networkNote: "Zero mobile data along most river gorges; sparse voice only.",
    fieldTip:
      "Switch phone to Battery-Saver Trail Mode and keep saved emergency coordinates ready.",
  },
  {
    id: "dz_tumlong_mangan",
    name: "Tumlong-Mangan Slide Stretch Dead Zone",
    category: "dead_zone",
    lat: 27.419,
    lng: 88.575,
    elevationM: 1350,
    networkNote: "Frequent signal drops between Phodong and Mangan slide bends.",
    fieldTip:
      "Log group expenses offline in Crew Hub; updates sync automatically once reaching Mangan or Gangtok.",
  },
] as const;

const SIKKIM_TOKENS = [
  "sikkim",
  "gangtok",
  "pelling",
  "namchi",
  "lachung",
  "lachen",
  "tsomgo",
  "nathula",
  "zuluk",
  "ravangla",
  "yuksom",
  "singtam",
  "rangpo",
  "melli",
  "jorethang",
  "rumtek",
  "yumthang",
  "gurudongmar",
] as const;

const WEST_BENGAL_TOKENS = [
  "siliguri",
  "bagdogra",
  "ixb",
  "njp",
  "new jalpaiguri",
  "kurseong",
  "mirik",
  "darjeeling",
  "kalimpong",
  "lava",
  "rishyap",
  "lataguri",
  "dooars",
  "sevoke",
  "sukna",
  "matigara",
  "sandakphu",
  "manebhanjan",
] as const;

const WEST_SIKKIM_MELLI_TOKENS = [
  "pelling",
  "namchi",
  "ravangla",
  "jorethang",
  "yuksom",
] as const;

function isValidLatLngPair(pair: unknown): pair is [number, number] {
  if (!Array.isArray(pair) || pair.length < 2) {
    return false;
  }
  const lat = pair[0];
  const lng = pair[1];
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function normalizeRiskLevel(raw: string | undefined): "low" | "moderate" | "high" {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("high") || lower.includes("severe")) {
    return "high";
  }
  if (lower.includes("mod") || lower.includes("medium")) {
    return "moderate";
  }
  return "low";
}

function isSikkimPlace(name: string): boolean {
  const lower = name.toLowerCase();
  return SIKKIM_TOKENS.some((token) => lower.includes(token));
}

function isWestBengalPlace(name: string): boolean {
  const lower = name.toLowerCase();
  return WEST_BENGAL_TOKENS.some((token) => lower.includes(token));
}

export function inferBorderHandoffHub(
  origin: string,
  destination: string,
  corridorName = "",
  corridorId = ""
): string | null {
  const originIsSikkim = isSikkimPlace(origin);
  const destIsSikkim = isSikkimPlace(destination);
  const originIsWb = isWestBengalPlace(origin);
  const destIsWb = isWestBengalPlace(destination);

  const crossesBorder =
    (originIsWb && destIsSikkim) || (originIsSikkim && destIsWb);
  if (!crossesBorder) {
    return null;
  }

  const combinedRoute = `${corridorName} ${corridorId}`.toLowerCase();
  if (combinedRoute.includes("reshi") || combinedRoute.includes("pedong")) {
    return "Reshi / Pedong Crossing";
  }
  if (combinedRoute.includes("melli")) {
    return "Melli Checkpost";
  }

  const combinedPlaces = `${origin} ${destination}`.toLowerCase();
  if (
    WEST_SIKKIM_MELLI_TOKENS.some((token) => combinedPlaces.includes(token))
  ) {
    return "Melli Checkpost";
  }

  return "Rangpo Checkpost";
}

export function resolveHubCoord(placeName: string): [number, number] | null {
  const normalized = placeName.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  const exact = REGIONAL_HUB_COORDS[normalized];
  if (exact) {
    return [exact[0], exact[1]];
  }

  if (normalized.includes("new jalpaiguri") || normalized.includes("njp")) {
    const pt = REGIONAL_HUB_COORDS.njp;
    return pt ? [pt[0], pt[1]] : null;
  }
  if (normalized.includes("ixb") || normalized.includes("bagdogra")) {
    const pt = REGIONAL_HUB_COORDS.bagdogra;
    return pt ? [pt[0], pt[1]] : null;
  }
  if (normalized.includes("dooars") || normalized.includes("gorumara")) {
    const pt = REGIONAL_HUB_COORDS.lataguri;
    return pt ? [pt[0], pt[1]] : null;
  }

  for (const [key, coords] of Object.entries(REGIONAL_HUB_COORDS)) {
    if (normalized.includes(key)) {
      return [coords[0], coords[1]];
    }
  }

  return null;
}

export function haversineKm(
  a: [number, number],
  b: [number, number]
): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const clamped = Math.min(1, Math.max(0, h));
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(clamped));
}

export function formatDurationCompact(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "~0m";
  }
  const rounded = Math.round(minutes);
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) {
    return `~${mins}m`;
  }
  if (mins === 0) {
    return `~${hrs}h`;
  }
  return `~${hrs}h ${mins}m`;
}

function replaceEndpoints(
  basePoints: [number, number][],
  startCoord: [number, number] | null,
  endCoord: [number, number] | null
): [number, number][] {
  const copy: [number, number][] = basePoints.map(([lat, lng]) => [lat, lng]);
  if (startCoord && copy.length > 0) {
    copy[0] = [startCoord[0], startCoord[1]];
  }
  if (endCoord && copy.length > 1) {
    copy[copy.length - 1] = [endCoord[0], endCoord[1]];
  }
  return copy;
}

function buildGenericFallbackCorridors(
  origin: string,
  destination: string,
  startCoord: [number, number],
  endCoord: [number, number]
): NormalizedCorridor[] {
  const straightKm = Math.max(4, haversineKm(startCoord, endCoord));
  const isHill = Math.max(startCoord[0], endCoord[0]) > 26.82;
  const primaryKm = Math.round(straightKm * (isHill ? 1.42 : 1.28));
  const speedKmh = isHill ? 28 : 38;
  const primaryMinutes = Math.max(
    20,
    Math.round((primaryKm / speedKmh) * 60)
  );
  const midLat = (startCoord[0] + endCoord[0]) / 2;
  const midLng = (startCoord[1] + endCoord[1]) / 2;
  const offset = Math.min(0.055, Math.max(0.015, straightKm * 0.001));

  return [
    {
      id: "fallback-primary",
      name: `${origin} to ${destination} Direct Corridor`,
      summary: isHill
        ? "Offline mountain alignment; depart early to preserve daylight visibility."
        : "Offline regional highway alignment between origin and destination.",
      distanceKm: primaryKm,
      durationMinutes: primaryMinutes,
      riskLevel: isHill ? "moderate" : "low",
      isPrimary: true,
      isBlocked: false,
      borderHandoffHub: inferBorderHandoffHub(
        origin,
        destination,
        "Direct Corridor",
        "fallback-primary"
      ),
      points: [
        [startCoord[0], startCoord[1]],
        [Number(midLat.toFixed(4)), Number(midLng.toFixed(4))],
        [endCoord[0], endCoord[1]],
      ],
    },
    {
      id: "fallback-alternate",
      name: "Alternate Ridge Bypass",
      summary:
        "Backup regional alignment to consider if primary stretches face delays or road work.",
      distanceKm: Math.round(primaryKm * 1.18),
      durationMinutes: Math.round(primaryMinutes * 1.22),
      riskLevel: "low",
      isPrimary: false,
      isBlocked: false,
      borderHandoffHub: inferBorderHandoffHub(
        origin,
        destination,
        "Alternate Ridge Bypass",
        "fallback-alternate"
      ),
      points: [
        [startCoord[0], startCoord[1]],
        [
          Number((midLat + offset).toFixed(4)),
          Number((midLng + offset).toFixed(4)),
        ],
        [endCoord[0], endCoord[1]],
      ],
    },
  ];
}

function buildOfflineFallbackCorridors(
  origin: string,
  destination: string
): NormalizedCorridor[] {
  const safeOrigin = origin.trim() || "Siliguri";
  const safeDest = destination.trim() || "Gangtok";
  const originLow = safeOrigin.toLowerCase();
  const destLow = safeDest.toLowerCase();

  const resolvedStart = resolveHubCoord(safeOrigin);
  const resolvedEnd = resolveHubCoord(safeDest);
  const foothillStart =
    originLow.includes("siliguri") ||
    originLow.includes("bagdogra") ||
    originLow.includes("ixb") ||
    originLow.includes("njp") ||
    originLow.includes("new jalpaiguri");

  if (foothillStart && destLow.includes("gangtok")) {
    return [
      {
        id: "nh10-rangpo-gangtok",
        name: "NH10 via Sevoke & Rangpo",
        summary:
          "Main Sikkim arterial corridor along the Teesta valley; allow 45 minutes buffer at Rangpo checkpost.",
        distanceKm: 114,
        durationMinutes: 255,
        riskLevel: "moderate",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: "Rangpo Checkpost",
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8842, 88.4728],
            [27.058, 88.427],
            [27.1756, 88.5318],
            [27.269, 88.591],
            [27.3314, 88.6138],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "kalimpong-pedong-reshi",
        name: "Kalimpong - Pedong - Reshi Bypass",
        summary:
          "Primary ridge alternate bypassing lower NH10 canyon stretches during heavy monsoon rain.",
        distanceKm: 134,
        durationMinutes: 310,
        riskLevel: "low",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: "Reshi / Pedong Crossing",
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8842, 88.4728],
            [27.0594, 88.4695],
            [27.152, 88.612],
            [27.245, 88.634],
            [27.3314, 88.6138],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "lava-gorubathan-reshi",
        name: "Gorubathan - Lava - Reshi Upper Bypass",
        summary:
          "Eastern forest detour suited to high-clearance SUVs when Teesta gorge faces closures.",
        distanceKm: 146,
        durationMinutes: 335,
        riskLevel: "low",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: "Reshi / Pedong Crossing",
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.868, 88.698],
            [27.0872, 88.6619],
            [27.176, 88.636],
            [27.3314, 88.6138],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
    ];
  }

  if (foothillStart && destLow.includes("darjeeling")) {
    return [
      {
        id: "rohini-corridor",
        name: "Rohini Road via Kurseong",
        summary:
          "Smooth hill climb with wide switchbacks; suitable for hatchbacks, sedans, and SUVs.",
        distanceKm: 68,
        durationMinutes: 165,
        riskLevel: "low",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8055, 88.3168],
            [26.8821, 88.2789],
            [26.9685, 88.261],
            [27.041, 88.2663],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "mirik-sukhiapokhri-alt",
        name: "Mirik & Sukhiapokhri Bypass",
        summary:
          "Scenic tea-valley detour bypassing Kurseong and Sonada fog stretches completely.",
        distanceKm: 82,
        durationMinutes: 200,
        riskLevel: "moderate",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8855, 88.1872],
            [26.9985, 88.165],
            [26.996, 88.248],
            [27.041, 88.2663],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "nh110-tindharia",
        name: "NH110 Hill Cart Road via Tindharia",
        summary:
          "Classic climb paralleling the toy-train track; allow buffer around railway crossings.",
        distanceKm: 74,
        durationMinutes: 190,
        riskLevel: "moderate",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.783, 88.366],
            [26.852, 88.334],
            [26.8821, 88.2789],
            [27.041, 88.2663],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
    ];
  }

  if (foothillStart && destLow.includes("kalimpong")) {
    return [
      {
        id: "nh10-teesta-kalimpong",
        name: "NH10 Teesta Valley via Sevoke",
        summary:
          "Fastest river-side approach via Coronation Bridge; verify monsoon river advisories.",
        distanceKm: 66,
        durationMinutes: 150,
        riskLevel: "moderate",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8842, 88.4728],
            [26.985, 88.431],
            [27.0594, 88.4695],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "peshok-tea-ridge",
        name: "Peshok Tea Ridge Bypass",
        summary:
          "Reliable ridge detour overlooking the Rangeet-Teesta confluence when lower NH10 slows.",
        distanceKm: 84,
        durationMinutes: 205,
        riskLevel: "low",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8821, 88.2789],
            [27.0245, 88.374],
            [27.0594, 88.4695],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
    ];
  }

  if (foothillStart && destLow.includes("pelling")) {
    return [
      {
        id: "siliguri-melli-pelling",
        name: "NH10 via Melli & Jorethang",
        summary:
          "Standard West Sikkim approach with mandatory WB-to-SK vehicle handoff at Melli.",
        distanceKm: 135,
        durationMinutes: 300,
        riskLevel: "moderate",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: "Melli Checkpost",
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8842, 88.4728],
            [27.092, 88.458],
            [27.136, 88.288],
            [27.3198, 88.24],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
      {
        id: "darjeeling-jorethang-pelling",
        name: "Hill Ridge Alternate via Namchi",
        summary:
          "Scenic ridge option via Namchi when river valley traffic builds near Melli.",
        distanceKm: 148,
        durationMinutes: 340,
        riskLevel: "low",
        isPrimary: false,
        isBlocked: false,
        borderHandoffHub: "Melli Checkpost",
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [27.092, 88.458],
            [27.1667, 88.3639],
            [27.274, 88.316],
            [27.3198, 88.24],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
    ];
  }

  if (originLow.includes("gangtok") && destLow.includes("lachung")) {
    return [
      {
        id: "gangtok-lachung-highway",
        name: "North Sikkim Highway via Mangan & Chungthang",
        summary:
          "High-altitude permit corridor; refuel and draw cash at Mangan before entering Chungthang.",
        distanceKm: 116,
        durationMinutes: 300,
        riskLevel: "moderate",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: null,
        points: [
          [27.3314, 88.6138],
          [27.419, 88.575],
          [27.5094, 88.5322],
          [27.6042, 88.6472],
          [27.6891, 88.743],
        ],
      },
    ];
  }

  if (
    foothillStart &&
    (destLow.includes("lataguri") || destLow.includes("dooars"))
  ) {
    return [
      {
        id: "siliguri-lataguri-nh17",
        name: "NH17 via Sevoke, Oodlabari & Chalsa",
        summary:
          "Smooth plains and tea-estate highway to Gorumara; watch for elephant crossings after dusk.",
        distanceKm: 76,
        durationMinutes: 120,
        riskLevel: "low",
        isPrimary: true,
        isBlocked: false,
        borderHandoffHub: null,
        points: replaceEndpoints(
          [
            [26.7271, 88.3953],
            [26.8842, 88.4728],
            [26.8712, 88.7381],
            [26.7061, 88.7654],
          ],
          resolvedStart,
          resolvedEnd
        ),
      },
    ];
  }

  if (resolvedStart && resolvedEnd) {
    const distance = haversineKm(resolvedStart, resolvedEnd);
    if (distance >= 1) {
      return buildGenericFallbackCorridors(
        safeOrigin,
        safeDest,
        resolvedStart,
        resolvedEnd
      );
    }
  }

  // Safe default North Bengal -> Sikkim arterial fallback
  return buildOfflineFallbackCorridors("Siliguri", "Gangtok");
}

function summarizeBackendCorridor(route: CorridorOption): string {
  const note = route.vehicle_note.trim();
  if (note.length > 0) {
    return note;
  }
  const slope = route.slope_grade.trim();
  if (slope.length > 0) {
    return `${slope} alignment.`;
  }
  if (Array.isArray(route.highlights) && route.highlights.length > 0) {
    return `Via ${route.highlights.slice(0, 3).join(", ")}.`;
  }
  return "Regional hill corridor.";
}

export function normalizeCorridorsFromPlan(
  routePlan: RoutePlanResponse | null,
  origin: string,
  destination: string
): NormalizedCorridor[] {
  if (routePlan && Array.isArray(routePlan.routes) && routePlan.routes.length > 0) {
    const normalized: NormalizedCorridor[] = [];
    for (const route of routePlan.routes) {
      const validPoints: [number, number][] = Array.isArray(route.coordinates)
        ? route.coordinates.filter(isValidLatLngPair).map(([lat, lng]) => [lat, lng])
        : [];
      if (validPoints.length < 2) {
        continue;
      }

      const distanceKm =
        typeof route.distance_km === "number" &&
        Number.isFinite(route.distance_km) &&
        route.distance_km >= 0
          ? Number(route.distance_km.toFixed(1))
          : 0;
      const durationMinutes =
        typeof route.duration_min === "number" &&
        Number.isFinite(route.duration_min) &&
        route.duration_min >= 0
          ? Math.round(route.duration_min)
          : 0;

      normalized.push({
        id: route.id,
        name: route.name,
        summary: summarizeBackendCorridor(route),
        distanceKm,
        durationMinutes,
        riskLevel: normalizeRiskLevel(route.landslide_risk),
        isPrimary: Boolean(route.is_primary),
        isBlocked: Boolean(route.blocked),
        borderHandoffHub: inferBorderHandoffHub(
          routePlan.origin || origin,
          routePlan.destination || destination,
          route.name,
          route.id
        ),
        points: validPoints,
      });
    }

    if (normalized.length > 0) {
      return normalized;
    }
  }

  return buildOfflineFallbackCorridors(origin, destination);
}

export function filterWaypointsNearCorridor(
  corridor: NormalizedCorridor | null,
  activeCategories: readonly WaypointCategory[],
  maxDistanceKm = 18
): CockpitWaypoint[] {
  if (activeCategories.length === 0) {
    return [];
  }

  const categorySet = new Set<WaypointCategory>(activeCategories);
  const matched = REGIONAL_COCKPIT_WAYPOINTS.filter((wp) =>
    categorySet.has(wp.category)
  );

  if (!corridor || corridor.points.length === 0) {
    return matched;
  }

  const threshold =
    Number.isFinite(maxDistanceKm) && maxDistanceKm > 0 ? maxDistanceKm : 18;

  const nearby = matched.filter((wp) => {
    const wpCoord: [number, number] = [wp.lat, wp.lng];
    return corridor.points.some((pt) => haversineKm(wpCoord, pt) <= threshold);
  });

  return nearby.length > 0 ? nearby : matched;
}

export function computeCorridorBounds(
  corridors: readonly NormalizedCorridor[]
): [[number, number], [number, number]] {
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let count = 0;

  for (const corridor of corridors) {
    for (const point of corridor.points) {
      if (!isValidLatLngPair(point)) {
        continue;
      }
      const [lat, lng] = point;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      count += 1;
    }
  }

  if (count === 0) {
    return [
      [DEFAULT_CORRIDOR_BOUNDS[0][0], DEFAULT_CORRIDOR_BOUNDS[0][1]],
      [DEFAULT_CORRIDOR_BOUNDS[1][0], DEFAULT_CORRIDOR_BOUNDS[1][1]],
    ];
  }

  if (Math.abs(maxLat - minLat) < 0.01) {
    minLat -= 0.04;
    maxLat += 0.04;
  }
  if (Math.abs(maxLng - minLng) < 0.01) {
    minLng -= 0.04;
    maxLng += 0.04;
  }

  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}
