export type MeetupOptimizationMode = "balanced" | "shortest_total";

export type MeetupRegion =
  | "Plains Gate"
  | "Darjeeling Hills"
  | "Kalimpong & Lava"
  | "Dooars"
  | "Sikkim Corridor";

export interface RegionalMeetupHub {
  id: string;
  name: string;
  shortLabel: string;
  region: MeetupRegion;
  lat: number;
  lng: number;
  elevationM: number;
  isHillTown: boolean;
  transitNote: string;
  parkingAndStandNote: string;
  aliases: readonly string[];
}

export interface MemberOriginInput {
  id: string;
  memberName: string;
  originLabel: string;
}

export interface MemberLegEstimate {
  memberName: string;
  originLabel: string;
  distanceKm: number;
  etaMinutes: number;
}

export interface MeetupCandidateResult {
  hubId: string;
  hubName: string;
  region: string;
  lat: number;
  lng: number;
  elevationM: number;
  fairnessScore: number;
  maxEtaMinutes: number;
  minEtaMinutes: number;
  spreadMinutes: number;
  totalEtaMinutes: number;
  averageEtaMinutes: number;
  transitNote: string;
  parkingAndStandNote: string;
  memberLegs: MemberLegEstimate[];
}

export interface FairMeetupSolution {
  mode: MeetupOptimizationMode;
  source: "live" | "offline_regional";
  recommended: MeetupCandidateResult;
  alternatives: MeetupCandidateResult[];
  summaryNote: string;
}

export interface MeetupQuickPreset {
  id: string;
  label: string;
  origins: ReadonlyArray<{ memberName: string; originLabel: string }>;
}

/**
 * Verified North Bengal, Dooars, and Sikkim regional hubs grounded in
 * backend/data/north_bengal_seed.json and corridor_waypoints.json.
 */
export const REGIONAL_MEETUP_HUBS: readonly RegionalMeetupHub[] = [
  {
    id: "siliguri_junction",
    name: "Siliguri Junction",
    shortLabel: "Siliguri",
    region: "Plains Gate",
    lat: 26.7271,
    lng: 88.3953,
    elevationM: 122,
    isHillTown: false,
    transitNote: "Direct shared Sumo, SNT, and bus links to Darjeeling, Kalimpong, Dooars, and Gangtok.",
    parkingAndStandNote: "Tenzing Norgay Bus Terminus, taxi bays, and Hill Cart Road pickup lanes.",
    aliases: ["siliguri", "junction", "darjeeling more", "sevoke road", "tenzing norgay"],
  },
  {
    id: "njp",
    name: "New Jalpaiguri (NJP)",
    shortLabel: "NJP",
    region: "Plains Gate",
    lat: 26.6833,
    lng: 88.4437,
    elevationM: 114,
    isHillTown: false,
    transitNote: "Primary broad-gauge rail arrival hub linking Kolkata, Delhi, and Northeast trains.",
    parkingAndStandNote: "Prepaid taxi counter and shared jeep bay right outside the main station exit.",
    aliases: ["njp", "new jalpaiguri", "new jalpaiguri station"],
  },
  {
    id: "bagdogra",
    name: "Bagdogra Airport (IXB)",
    shortLabel: "Bagdogra (IXB)",
    region: "Plains Gate",
    lat: 26.6812,
    lng: 88.3286,
    elevationM: 126,
    isHillTown: false,
    transitNote: "Regional airport gateway with direct access to Mirik, Rohini, and Siliguri.",
    parkingAndStandNote: "Prepaid airport cab desk and short-stay pickup lane outside Arrivals.",
    aliases: ["ixb", "bagdogra", "bagdogra airport", "bihar more"],
  },
  {
    id: "sevoke_bridge",
    name: "Sevoke Coronation Bridge",
    shortLabel: "Sevoke Bridge",
    region: "Plains Gate",
    lat: 26.8992,
    lng: 88.4728,
    elevationM: 162,
    isHillTown: false,
    transitNote: "Key junction splitting NH10 toward Sikkim/Kalimpong and NH17 toward Dooars.",
    parkingAndStandNote: "Roadside tea stops and pull-offs; verify NH10 status before entering the gorge.",
    aliases: ["sevoke", "coronation bridge", "sevoke bridge"],
  },
  {
    id: "kurseong",
    name: "Kurseong",
    shortLabel: "Kurseong",
    region: "Darjeeling Hills",
    lat: 26.8821,
    lng: 88.2789,
    elevationM: 1458,
    isHillTown: true,
    transitNote: "Mid-hill stop along NH110 and Rohini linking Siliguri and Darjeeling.",
    parkingAndStandNote: "Kurseong Railway Station taxi stand and multi-level town parking near Mall Road.",
    aliases: ["kurseong", "kurseong station"],
  },
  {
    id: "mirik",
    name: "Mirik",
    shortLabel: "Mirik",
    region: "Darjeeling Hills",
    lat: 26.8855,
    lng: 88.1872,
    elevationM: 1495,
    isHillTown: true,
    transitNote: "Calm lakeside hill town along the Dudhia-Garidhura bypass from Bagdogra.",
    parkingAndStandNote: "Wide Sumendu lakeside parking and calm cafe belt for regrouping.",
    aliases: ["mirik", "sumendu", "mirik lake"],
  },
  {
    id: "darjeeling",
    name: "Darjeeling",
    shortLabel: "Darjeeling",
    region: "Darjeeling Hills",
    lat: 27.041,
    lng: 88.2663,
    elevationM: 2042,
    isHillTown: true,
    transitNote: "Major ridge town linked via Rohini, NH110, Mirik, and Peshok tea ridge.",
    parkingAndStandNote: "Clubside taxi stand and Motor Stand below Chowrasta; Mall Road is pedestrian-only.",
    aliases: ["darjeeling", "chowrasta", "ghoom", "mall road"],
  },
  {
    id: "kalimpong",
    name: "Kalimpong",
    shortLabel: "Kalimpong",
    region: "Kalimpong & Lava",
    lat: 27.0594,
    lng: 88.4695,
    elevationM: 1250,
    isHillTown: true,
    transitNote: "Milder ridge hub connecting Teesta Bazaar, Lava/Rishyap, and Pedong bypass.",
    parkingAndStandNote: "Kalimpong Motor Stand and Damber Chowk shared cab hub.",
    aliases: ["kalimpong", "damber chowk", "kalimpong motor stand"],
  },
  {
    id: "teesta_bazaar",
    name: "Teesta Bazaar",
    shortLabel: "Teesta Bazaar",
    region: "Kalimpong & Lava",
    lat: 27.058,
    lng: 88.427,
    elevationM: 210,
    isHillTown: true,
    transitNote: "River confluence crossroads connecting Darjeeling (Peshok), Kalimpong, and NH10.",
    parkingAndStandNote: "Riverside market bays and shared jeep interchange for bridge crossings.",
    aliases: ["teesta", "teesta bazaar", "peshok junction"],
  },
  {
    id: "rangpo",
    name: "Rangpo Checkpost",
    shortLabel: "Rangpo",
    region: "Sikkim Corridor",
    lat: 27.1756,
    lng: 88.5318,
    elevationM: 325,
    isHillTown: true,
    transitNote: "Primary WB-to-SK border gate and commercial vehicle handoff hub for Gangtok.",
    parkingAndStandNote: "Dedicated WB drop bay, SK cab rank, ATM, and entry verification desk.",
    aliases: ["rangpo", "rangpo checkpost", "rangpo border"],
  },
  {
    id: "melli",
    name: "Melli Bazaar",
    shortLabel: "Melli",
    region: "Sikkim Corridor",
    lat: 27.092,
    lng: 88.458,
    elevationM: 240,
    isHillTown: true,
    transitNote: "WB-SK border junction splitting routes toward Jorethang/Pelling and Kalimpong.",
    parkingAndStandNote: "Riverside tea halts and taxi interchange near the Sikkim bridge gate.",
    aliases: ["melli", "melli bazaar", "melli checkpost"],
  },
  {
    id: "gangtok",
    name: "Gangtok",
    shortLabel: "Gangtok",
    region: "Sikkim Corridor",
    lat: 27.3314,
    lng: 88.6138,
    elevationM: 1650,
    isHillTown: true,
    transitNote: "East Sikkim capital and staging base for Tsomgo, Nathula, and North Sikkim.",
    parkingAndStandNote: "SNT Bus Stand and Deorali/Vajra private cab ranks below pedestrian MG Marg.",
    aliases: ["gangtok", "mg marg", "snt"],
  },
  {
    id: "lataguri",
    name: "Lataguri (Dooars)",
    shortLabel: "Lataguri",
    region: "Dooars",
    lat: 26.7061,
    lng: 88.7654,
    elevationM: 105,
    isHillTown: false,
    transitNote: "Flat plains gateway to Gorumara and Chapramari forest jeep safari gates.",
    parkingAndStandNote: "Nature Interpretation Centre parking and Lataguri More cab bay.",
    aliases: ["lataguri", "dooars", "gorumara", "chalsa"],
  },
  {
    id: "jalpaiguri",
    name: "Jalpaiguri",
    shortLabel: "Jalpaiguri",
    region: "Dooars",
    lat: 26.5435,
    lng: 88.72,
    elevationM: 89,
    isHillTown: false,
    transitNote: "Southern plains rail and highway hub feeding Maynaguri and Lataguri.",
    parkingAndStandNote: "Station forecourt and highway bus stands with wide parking.",
    aliases: ["jalpaiguri", "jalpaiguri road"],
  },
  {
    id: "cooch_behar",
    name: "Cooch Behar",
    shortLabel: "Cooch Behar",
    region: "Dooars",
    lat: 26.3452,
    lng: 89.4482,
    elevationM: 43,
    isHillTown: false,
    transitNote: "Eastern Dooars heritage city connected to Alipurduar and Siliguri corridors.",
    parkingAndStandNote: "New Cooch Behar station and NBSTC bus depot parking.",
    aliases: ["cooch behar", "koch bihar", "ncb"],
  },
] as const;

export const MEETUP_QUICK_PRESETS: readonly MeetupQuickPreset[] = [
  {
    id: "plains_arrival_gate",
    label: "Plains Arrival Gate",
    origins: [
      { memberName: "Member 1", originLabel: "New Jalpaiguri (NJP)" },
      { memberName: "Member 2", originLabel: "Bagdogra Airport (IXB)" },
      { memberName: "Member 3", originLabel: "Siliguri Junction" },
    ],
  },
  {
    id: "north_bengal_hills",
    label: "North Bengal Hills Split",
    origins: [
      { memberName: "Member 1", originLabel: "Darjeeling" },
      { memberName: "Member 2", originLabel: "Kalimpong" },
      { memberName: "Member 3", originLabel: "Kurseong" },
    ],
  },
  {
    id: "wb_sk_corridor",
    label: "WB-SK Corridor Rendezvous",
    origins: [
      { memberName: "Member 1", originLabel: "Siliguri Junction" },
      { memberName: "Member 2", originLabel: "Kalimpong" },
      { memberName: "Member 3", originLabel: "Gangtok" },
    ],
  },
] as const;

const EARTH_RADIUS_KM = 6371;
const HILL_WINDING_FACTOR = 1.55;
const PLAINS_WINDING_FACTOR = 1.22;
const HILL_SPEED_KMH = 30;
const PLAINS_SPEED_KMH = 45;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function greatCircleKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function resolveHubByName(raw: string): RegionalMeetupHub | null {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized.length === 0) {
    return null;
  }

  for (const hub of REGIONAL_MEETUP_HUBS) {
    if (
      hub.id.toLowerCase() === normalized ||
      hub.name.toLowerCase() === normalized ||
      hub.shortLabel.toLowerCase() === normalized
    ) {
      return hub;
    }
  }

  for (const hub of REGIONAL_MEETUP_HUBS) {
    if (hub.aliases.some((alias) => alias === normalized)) {
      return hub;
    }
  }

  for (const hub of REGIONAL_MEETUP_HUBS) {
    if (
      hub.name.toLowerCase().includes(normalized) ||
      hub.aliases.some((alias) => normalized.includes(alias))
    ) {
      return hub;
    }
  }

  return null;
}

export function estimateHillRoadLeg(
  from: RegionalMeetupHub,
  to: RegionalMeetupHub
): { distanceKm: number; etaMinutes: number } {
  if (from.id === to.id) {
    return { distanceKm: 0, etaMinutes: 0 };
  }

  const straightKm = greatCircleKm(from.lat, from.lng, to.lat, to.lng);
  const usesHillRoad = from.isHillTown || to.isHillTown;
  const factor = usesHillRoad ? HILL_WINDING_FACTOR : PLAINS_WINDING_FACTOR;
  const speedKmh = usesHillRoad ? HILL_SPEED_KMH : PLAINS_SPEED_KMH;

  const distanceKm = Math.round(straightKm * factor * 10) / 10;
  const etaMinutes = Math.max(5, Math.round((distanceKm / speedKmh) * 60));
  return { distanceKm, etaMinutes };
}

function finalizeFairnessScores(
  candidates: MeetupCandidateResult[]
): MeetupCandidateResult[] {
  if (candidates.length === 0) {
    return [];
  }

  const rawCosts = candidates.map(
    (item) => item.maxEtaMinutes * 0.65 + item.spreadMinutes * 0.35
  );
  const minCost = Math.min(...rawCosts);
  const maxCost = Math.max(...rawCosts);
  const span = Math.max(1, maxCost - minCost);

  return candidates.map((item, idx) => {
    const cost = rawCosts[idx] ?? minCost;
    const normalizedPenalty = (cost - minCost) / span;
    const absolutePenalty = Math.min(20, Math.round(item.spreadMinutes / 10));
    const rawScore = 98 - Math.round(normalizedPenalty * 48) - absolutePenalty;
    return {
      ...item,
      fairnessScore: Math.max(25, Math.min(100, rawScore)),
    };
  });
}

function sortCandidatesByMode(
  candidates: readonly MeetupCandidateResult[],
  mode: MeetupOptimizationMode
): MeetupCandidateResult[] {
  return [...candidates].sort((a, b) => {
    if (mode === "shortest_total") {
      if (a.totalEtaMinutes !== b.totalEtaMinutes) {
        return a.totalEtaMinutes - b.totalEtaMinutes;
      }
      if (a.spreadMinutes !== b.spreadMinutes) {
        return a.spreadMinutes - b.spreadMinutes;
      }
      return a.hubName.localeCompare(b.hubName);
    }

    const scoreA = a.maxEtaMinutes * 0.65 + a.spreadMinutes * 0.35;
    const scoreB = b.maxEtaMinutes * 0.65 + b.spreadMinutes * 0.35;
    if (scoreA !== scoreB) {
      return scoreA - scoreB;
    }
    if (a.totalEtaMinutes !== b.totalEtaMinutes) {
      return a.totalEtaMinutes - b.totalEtaMinutes;
    }
    return a.hubName.localeCompare(b.hubName);
  });
}

function buildSummaryNote(
  recommended: MeetupCandidateResult,
  mode: MeetupOptimizationMode
): string {
  if (mode === "shortest_total") {
    return `${recommended.hubName} minimizes combined crew drive time at roughly ${recommended.totalEtaMinutes} min total.`;
  }
  return `${recommended.hubName} keeps the longest commute near ${recommended.maxEtaMinutes} min with a ${recommended.spreadMinutes} min arrival gap.`;
}

export function solveFairMeetupOffline(
  origins: readonly MemberOriginInput[],
  mode: MeetupOptimizationMode = "balanced"
): FairMeetupSolution {
  const resolvedOrigins: Array<{ memberName: string; hub: RegionalMeetupHub }> =
    [];

  for (const entry of origins) {
    const hub = resolveHubByName(entry.originLabel);
    if (!hub) {
      continue;
    }
    const cleanName = entry.memberName.trim() || "Traveler";
    resolvedOrigins.push({ memberName: cleanName, hub });
  }

  if (resolvedOrigins.length < 2) {
    throw new Error(
      "Choose at least two valid regional starting hubs to calculate a fair meet-up."
    );
  }

  const evaluated: MeetupCandidateResult[] = REGIONAL_MEETUP_HUBS.map((hub) => {
    const memberLegs: MemberLegEstimate[] = resolvedOrigins.map((origin) => {
      const leg = estimateHillRoadLeg(origin.hub, hub);
      return {
        memberName: origin.memberName,
        originLabel: origin.hub.name,
        distanceKm: leg.distanceKm,
        etaMinutes: leg.etaMinutes,
      };
    });

    const etas = memberLegs.map((leg) => leg.etaMinutes);
    const maxEtaMinutes = Math.max(...etas);
    const minEtaMinutes = Math.min(...etas);
    const spreadMinutes = maxEtaMinutes - minEtaMinutes;
    const totalEtaMinutes = etas.reduce((acc, value) => acc + value, 0);
    const averageEtaMinutes = Math.round(totalEtaMinutes / etas.length);

    return {
      hubId: hub.id,
      hubName: hub.name,
      region: hub.region,
      lat: hub.lat,
      lng: hub.lng,
      elevationM: hub.elevationM,
      fairnessScore: 0,
      maxEtaMinutes,
      minEtaMinutes,
      spreadMinutes,
      totalEtaMinutes,
      averageEtaMinutes,
      transitNote: hub.transitNote,
      parkingAndStandNote: hub.parkingAndStandNote,
      memberLegs,
    };
  });

  const scored = finalizeFairnessScores(evaluated);
  const ranked = sortCandidatesByMode(scored, mode);
  const recommended = ranked[0];
  if (!recommended) {
    throw new Error("Could not calculate a meet-up hub right now.");
  }

  return {
    mode,
    source: "offline_regional",
    recommended,
    alternatives: ranked.slice(1, 3),
    summaryNote: buildSummaryNote(recommended, mode),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeCandidate(
  raw: unknown,
  origins: readonly MemberOriginInput[]
): MeetupCandidateResult | null {
  if (!isRecord(raw)) {
    return null;
  }

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const lat = typeof raw.lat === "number" && Number.isFinite(raw.lat) ? raw.lat : null;
  const lng = typeof raw.lng === "number" && Number.isFinite(raw.lng) ? raw.lng : null;
  if (!name || lat === null || lng === null) {
    return null;
  }

  const matchedHub = resolveHubByName(name);
  const rawLegs = Array.isArray(raw.per_friend) ? raw.per_friend : [];
  const memberLegs: MemberLegEstimate[] = [];

  for (let i = 0; i < rawLegs.length; i += 1) {
    const leg = rawLegs[i];
    if (!isRecord(leg)) {
      continue;
    }
    const eta =
      typeof leg.eta_min === "number" && Number.isFinite(leg.eta_min)
        ? Math.max(0, Math.round(leg.eta_min))
        : null;
    const km =
      typeof leg.approx_km === "number" && Number.isFinite(leg.approx_km)
        ? Math.max(0, Math.round(leg.approx_km * 10) / 10)
        : 0;
    if (eta === null) {
      continue;
    }
    const fallbackOrigin = origins[i];
    memberLegs.push({
      memberName:
        typeof leg.name === "string" && leg.name.trim().length > 0
          ? leg.name.trim()
          : (fallbackOrigin?.memberName ?? `Member ${i + 1}`),
      originLabel:
        typeof leg.location === "string" && leg.location.trim().length > 0
          ? leg.location.trim()
          : (fallbackOrigin?.originLabel ?? "Siliguri"),
      distanceKm: km,
      etaMinutes: eta,
    });
  }

  if (memberLegs.length === 0) {
    return null;
  }

  const etas = memberLegs.map((leg) => leg.etaMinutes);
  const maxEtaMinutes = Math.max(...etas);
  const minEtaMinutes = Math.min(...etas);
  const spreadMinutes = maxEtaMinutes - minEtaMinutes;
  const totalEtaMinutes = etas.reduce((acc, value) => acc + value, 0);
  const averageEtaMinutes = Math.round(totalEtaMinutes / etas.length);

  return {
    hubId:
      typeof raw.id === "string" && raw.id.trim().length > 0
        ? raw.id.trim()
        : (matchedHub?.id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
    hubName: name,
    region:
      typeof raw.area === "string" && raw.area.trim().length > 0
        ? raw.area.trim()
        : (matchedHub?.region ?? "Regional Corridor"),
    lat,
    lng,
    elevationM: matchedHub?.elevationM ?? 122,
    fairnessScore: 0,
    maxEtaMinutes,
    minEtaMinutes,
    spreadMinutes,
    totalEtaMinutes,
    averageEtaMinutes,
    transitNote:
      typeof raw.note === "string" && raw.note.trim().length > 0
        ? raw.note.trim()
        : (matchedHub?.transitNote ?? "Balanced regional rendezvous hub."),
    parkingAndStandNote:
      matchedHub?.parkingAndStandNote ??
      "Confirm local cab bay and roadside parking before departure.",
    memberLegs,
  };
}

/**
 * Safely normalizes a live /api/meetup response into FairMeetupSolution,
 * returning null if malformed so callers fall back cleanly to offline math.
 */
export function normalizeMeetupApiResponse(
  raw: unknown,
  origins: readonly MemberOriginInput[],
  mode: MeetupOptimizationMode
): FairMeetupSolution | null {
  if (!isRecord(raw)) {
    return null;
  }

  const list: unknown[] = [];
  if (Array.isArray(raw.candidates)) {
    list.push(...raw.candidates);
  }
  if (list.length === 0 && raw.recommended) {
    list.push(raw.recommended);
  }

  const normalized: MeetupCandidateResult[] = [];
  const seenIds = new Set<string>();
  for (const item of list) {
    const candidate = normalizeCandidate(item, origins);
    if (!candidate || seenIds.has(candidate.hubId)) {
      continue;
    }
    seenIds.add(candidate.hubId);
    normalized.push(candidate);
  }

  if (normalized.length === 0) {
    return null;
  }

  const scored = finalizeFairnessScores(normalized);
  const ranked = sortCandidatesByMode(scored, mode);
  const recommended = ranked[0];
  if (!recommended) {
    return null;
  }

  return {
    mode,
    source: "live",
    recommended,
    alternatives: ranked.slice(1, 3),
    summaryNote: buildSummaryNote(recommended, mode),
  };
}
