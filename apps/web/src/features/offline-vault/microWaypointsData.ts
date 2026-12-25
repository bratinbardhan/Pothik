export type MicroWaypointCategory =
  | "atm"
  | "fuel"
  | "dead_zone"
  | "checkpost"
  | "hospital";

export interface MicroWaypointCategoryMeta {
  id: MicroWaypointCategory;
  label: string;
  badgeLabel: string;
}

export interface MicroWaypointEntry {
  id: string;
  name: string;
  category: MicroWaypointCategory;
  corridor: string;
  corridorIds: readonly string[];
  lat: number;
  lng: number;
  elevationM: number;
  hoursNote: string;
  networkNote: string;
  fieldTip: string;
}

export interface MicroWaypointFilter {
  category?: "all" | MicroWaypointCategory;
  query?: string;
}

export const MICRO_WAYPOINT_CATEGORIES: readonly MicroWaypointCategoryMeta[] = [
  { id: "atm", label: "ATMs", badgeLabel: "ATM" },
  { id: "fuel", label: "Fuel Stations", badgeLabel: "Fuel" },
  { id: "dead_zone", label: "Dead Zones", badgeLabel: "Dead Zone" },
  { id: "checkpost", label: "Checkposts", badgeLabel: "Checkpost" },
  { id: "hospital", label: "Hospitals", badgeLabel: "Hospital" },
] as const;

/**
 * Offline mirror of verified operational waypoints from backend/data/corridor_waypoints.json.
 */
export const OFFLINE_MICRO_WAYPOINTS: readonly MicroWaypointEntry[] = [
  {
    id: "chk_rangpo",
    name: "Rangpo Checkpost (WB-SK Border)",
    category: "checkpost",
    corridor: "NH10 / Siliguri-Gangtok",
    corridorIds: ["nh10-rangpo-gangtok", "siliguri_gangtok"],
    lat: 27.1756,
    lng: 88.5318,
    elevationM: 325,
    hoursNote: "06:00-19:00 IST recommended (24x7 gate)",
    networkNote: "Reliable 4G voice and data on both banks.",
    fieldTip:
      "Primary WB-to-SK commercial taxi handoff and Foreign National ILP stamping desk; allow 45 minutes in peak season.",
  },
  {
    id: "chk_melli",
    name: "Melli Checkpost (WB-SK Border)",
    category: "checkpost",
    corridor: "Siliguri-Pelling / Teesta-Kalimpong",
    corridorIds: ["siliguri_pelling", "nh10-teesta-kalimpong"],
    lat: 27.092,
    lng: 88.458,
    elevationM: 240,
    hoursNote: "06:00-19:00 IST recommended (24x7 gate)",
    networkNote: "Moderate 4G signal; occasional dips in valley rain.",
    fieldTip:
      "Primary state gate for Pelling, Jorethang, and Namchi with mandatory WB-to-SK commercial vehicle transfer.",
  },
  {
    id: "chk_chungthang",
    name: "Chungthang Checkpost",
    category: "checkpost",
    corridor: "Gangtok-Lachung / North Sikkim",
    corridorIds: ["nh10-rangpo-gangtok", "gangtok_lachung_yumthang"],
    lat: 27.6042,
    lng: 88.6472,
    elevationM: 1790,
    hoursNote: "Daylight only (06:00-17:00 IST)",
    networkNote: "Patchy BSNL/Jio; data fails frequently after storms.",
    fieldTip:
      "Fork town splitting North Sikkim permits toward Lachen (left) and Lachung (right); keep printed RAP copies handy.",
  },
  {
    id: "chk_manebhanjan",
    name: "Manebhanjan Forest Gate & Checkpost",
    category: "checkpost",
    corridor: "Rohini / Darjeeling-Sandakphu",
    corridorIds: ["rohini-corridor", "darjeeling_sandakphu"],
    lat: 26.9885,
    lng: 88.12,
    elevationM: 1928,
    hoursNote: "06:00-16:00 IST (Closed Jun 16-Sep 15)",
    networkNote: "Weak ridge signal; download offline maps before departure.",
    fieldTip:
      "Entry counter for Singalila National Park permits, mandatory guide slips, and 4x4 Land Rover syndicate bookings.",
  },
  {
    id: "chk_sevoke_coronation",
    name: "Sevoke Coronation Bridge Junction",
    category: "checkpost",
    corridor: "NH10 / Dooars Gateway",
    corridorIds: [
      "nh10-rangpo-gangtok",
      "nh10-teesta-kalimpong",
      "siliguri_lataguri",
    ],
    lat: 26.8992,
    lng: 88.4728,
    elevationM: 162,
    hoursNote: "24x7 police traffic point",
    networkNote: "Strong 4G signal before entering Teesta Gorge.",
    fieldTip:
      "Final reliable check for NH10 landslide closures before turning left toward Teesta/Gangtok or right toward Dooars.",
  },
  {
    id: "hosp_nbmch_siliguri",
    name: "North Bengal Medical College & Hospital",
    category: "hospital",
    corridor: "Siliguri / Rohini / NH10",
    corridorIds: ["rohini-corridor", "nh10-rangpo-gangtok", "bagdogra_mirik"],
    lat: 26.6878,
    lng: 88.3935,
    elevationM: 122,
    hoursNote: "24x7 emergency & trauma",
    networkNote: "Strong 4G/5G coverage.",
    fieldTip:
      "Major tertiary referral hospital near Siliguri and Matigara serving all North Bengal and Sikkim corridors.",
  },
  {
    id: "hosp_darjeeling_eden",
    name: "Darjeeling Eden District Hospital",
    category: "hospital",
    corridor: "Rohini / NH110 Darjeeling",
    corridorIds: [
      "rohini-corridor",
      "nh110-tindharia",
      "pankhabari-shortcut",
    ],
    lat: 27.0442,
    lng: 88.2635,
    elevationM: 2042,
    hoursNote: "24x7 emergency",
    networkNote: "Stable 4G coverage inside town.",
    fieldTip:
      "District hospital near Chowk Bazaar for acute hill emergencies and oxygen stabilization.",
  },
  {
    id: "hosp_stnm_gangtok",
    name: "STNM Hospital (Sochakgang, Gangtok)",
    category: "hospital",
    corridor: "NH10 / East Sikkim",
    corridorIds: ["nh10-rangpo-gangtok", "kalimpong-pedong-reship"],
    lat: 27.3452,
    lng: 88.6185,
    elevationM: 1650,
    hoursNote: "24x7 multi-specialty emergency (03592-202049)",
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Primary state referral hospital in East Sikkim; essential fallback for AMS evacuations from Tsomgo, Nathula, or North Sikkim.",
  },
  {
    id: "hosp_kalimpong_district",
    name: "Kalimpong District Hospital",
    category: "hospital",
    corridor: "Kalimpong / Lava-Gorubathan",
    corridorIds: [
      "nh10-teesta-kalimpong",
      "peshok-tea-ridge",
      "lava-gorubathan",
    ],
    lat: 27.0622,
    lng: 88.467,
    elevationM: 1250,
    hoursNote: "24x7 emergency",
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Main hill hospital above Damber Chowk supporting NH10 and Lava-Rishyap bypass travelers.",
  },
  {
    id: "hosp_kurseong_sdh",
    name: "Kurseong Sub-Divisional Hospital",
    category: "hospital",
    corridor: "Rohini / NH110 Kurseong",
    corridorIds: [
      "rohini-kurseong",
      "nh110-tindharia-kurseong",
      "pankhabari-kurseong",
    ],
    lat: 26.881,
    lng: 88.2805,
    elevationM: 1458,
    hoursNote: "24x7 hill emergency (0354-2344222)",
    networkNote: "Moderate 4G signal; fog can soften reception.",
    fieldTip:
      "Mid-corridor trauma and first-aid stop right along NH110 between Siliguri and Darjeeling.",
  },
  {
    id: "hosp_malbazar_ssh",
    name: "Malbazar Super Speciality Hospital",
    category: "hospital",
    corridor: "Siliguri-Lataguri / Dooars",
    corridorIds: ["siliguri_lataguri", "lava-gorubathan"],
    lat: 26.8712,
    lng: 88.7381,
    elevationM: 135,
    hoursNote: "24x7 emergency",
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Closest multi-specialty emergency hospital serving Chalsa, Lataguri, Gorumara, and Gorubathan foothills.",
  },
  {
    id: "atm_siliguri_junction",
    name: "Siliguri Sevoke Road & Junction ATM Hub",
    category: "atm",
    corridor: "Siliguri / NH10 / Dooars",
    corridorIds: [
      "rohini-corridor",
      "nh10-rangpo-gangtok",
      "siliguri_lataguri",
    ],
    lat: 26.7278,
    lng: 88.4235,
    elevationM: 122,
    hoursNote: "24x7 (multiple bank ATMs)",
    networkNote: "Strong 4G/5G coverage.",
    fieldTip:
      "Withdraw small INR notes (INR 100 / 200 / 500) before ascending hills where UPI fails.",
  },
  {
    id: "atm_rangpo_bazaar",
    name: "Rangpo Bazaar ATM",
    category: "atm",
    corridor: "NH10 / Siliguri-Gangtok",
    corridorIds: ["nh10-rangpo-gangtok", "siliguri_gangtok"],
    lat: 27.1768,
    lng: 88.5305,
    elevationM: 325,
    hoursNote: "06:00-22:00 IST typical (check cash stock)",
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Useful cash stop during the WB-SK cab handoff before heading up toward Singtam and Gangtok.",
  },
  {
    id: "atm_gangtok_mg_marg",
    name: "Gangtok MG Marg ATM Cluster",
    category: "atm",
    corridor: "NH10 / Gangtok-North Sikkim",
    corridorIds: ["nh10-rangpo-gangtok", "gangtok_lachung_yumthang"],
    lat: 27.329,
    lng: 88.613,
    elevationM: 1650,
    hoursNote: "24x7 (multiple national banks)",
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Withdraw full cash buffer for permit extensions, Zero Point fees, and North Sikkim homestays before leaving Gangtok.",
  },
  {
    id: "atm_mangan_bazaar",
    name: "Mangan Bazaar ATM",
    category: "atm",
    corridor: "Gangtok-Lachung / North Sikkim",
    corridorIds: ["gangtok_lachung_yumthang", "nh10-rangpo-gangtok"],
    lat: 27.5094,
    lng: 88.5322,
    elevationM: 1220,
    hoursNote: "Daylight preferred (cash stock fluctuates)",
    networkNote: "Moderate 4G signal; degrades further north.",
    fieldTip:
      "Last reliable ATM before Chungthang, Lachen, Lachung, and Gurudongmar Valley stretches.",
  },
  {
    id: "atm_kalimpong_main",
    name: "Kalimpong Main Road ATM Hub",
    category: "atm",
    corridor: "Kalimpong / Pedong / Lava",
    corridorIds: [
      "nh10-teesta-kalimpong",
      "kalimpong-pedong-reship",
      "lava-gorubathan",
    ],
    lat: 27.0589,
    lng: 88.4694,
    elevationM: 1250,
    hoursNote: "24x7 (multiple banks near Damber Chowk)",
    networkNote: "Reliable 4G signal.",
    fieldTip:
      "Stock up on cash here before continuing to Pedong, Lava, Rishyap, or Reshi where ATMs are scarce.",
  },
  {
    id: "atm_lataguri_bazaar",
    name: "Lataguri Bazaar ATM",
    category: "atm",
    corridor: "Siliguri-Lataguri / Dooars",
    corridorIds: ["siliguri_lataguri"],
    lat: 26.7065,
    lng: 88.7658,
    elevationM: 105,
    hoursNote: "07:00-21:00 IST typical",
    networkNote: "Moderate 4G signal.",
    fieldTip:
      "Handy for cash safari fees and guide tips near Gorumara Nature Interpretation Centre.",
  },
  {
    id: "atm_darjeeling_chowrasta",
    name: "Darjeeling Chowrasta / Mall Road ATM",
    category: "atm",
    corridor: "Rohini / Darjeeling-Sandakphu",
    corridorIds: [
      "rohini-corridor",
      "nh110-tindharia",
      "darjeeling_sandakphu",
    ],
    lat: 27.0416,
    lng: 88.2672,
    elevationM: 2042,
    hoursNote: "24x7 (multiple ATMs around Chowrasta)",
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Last wide ATM choice before heading toward Manebhanjan, Sandakphu, or quiet tea-garden homestays.",
  },
  {
    id: "fuel_sevoke_road_iocl",
    name: "Sevoke Road IOCL Fuel Station (Siliguri)",
    category: "fuel",
    corridor: "NH10 / Dooars Gateway",
    corridorIds: [
      "nh10-rangpo-gangtok",
      "nh10-teesta-kalimpong",
      "siliguri_lataguri",
    ],
    lat: 26.746,
    lng: 88.4365,
    elevationM: 124,
    hoursNote: "24x7",
    networkNote: "Strong 4G coverage.",
    fieldTip:
      "Top up tanks before entering NH10 or Dooars forest stretches to skip hillside queue times.",
  },
  {
    id: "fuel_rangpo_bpcl",
    name: "Rangpo BPCL Fuel Station",
    category: "fuel",
    corridor: "NH10 / Siliguri-Gangtok",
    corridorIds: ["nh10-rangpo-gangtok", "siliguri_gangtok"],
    lat: 27.1815,
    lng: 88.5312,
    elevationM: 340,
    hoursNote: "06:00-21:00 IST",
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Convenient top-up immediately inside Sikkim after clearing Rangpo checkpost.",
  },
  {
    id: "fuel_ghoom_jorebunglow",
    name: "Ghoom / Jorebunglow Fuel Station",
    category: "fuel",
    corridor: "Rohini / Darjeeling / Peshok",
    corridorIds: ["rohini-corridor", "nh110-tindharia", "peshok-tea-ridge"],
    lat: 27.011,
    lng: 88.245,
    elevationM: 2258,
    hoursNote: "06:30-20:00 IST",
    networkNote: "Moderate 4G signal; misty evenings.",
    fieldTip:
      "Key ridge fuel stop serving Darjeeling, Peshok detour, and Mirik-Sukhiapokhri approaches.",
  },
  {
    id: "fuel_kalimpong_10th_mile",
    name: "Kalimpong 10th Mile Fuel Station",
    category: "fuel",
    corridor: "Kalimpong / Pedong / Lava",
    corridorIds: [
      "nh10-teesta-kalimpong",
      "kalimpong-pedong-reship",
      "lava-gorubathan",
    ],
    lat: 27.0642,
    lng: 88.472,
    elevationM: 1245,
    hoursNote: "06:30-20:00 IST",
    networkNote: "Good 4G coverage.",
    fieldTip:
      "Refuel before taking the Pedong-Reshi or Lava-Gorubathan bypass roads.",
  },
  {
    id: "fuel_chalsa_lataguri",
    name: "Chalsa / Lataguri Fuel Station",
    category: "fuel",
    corridor: "Siliguri-Lataguri / Dooars",
    corridorIds: ["siliguri_lataguri", "lava-gorubathan"],
    lat: 26.8685,
    lng: 88.786,
    elevationM: 148,
    hoursNote: "06:00-21:00 IST",
    networkNote: "Stable 4G signal.",
    fieldTip:
      "Refuel here before entering Chapramari, Murti, or the eastern Gorubathan climb toward Lava.",
  },
  {
    id: "fuel_chungthang_warning",
    name: "Chungthang Fuel Warning Point",
    category: "fuel",
    corridor: "Gangtok-Lachung / North Sikkim",
    corridorIds: ["gangtok_lachung_yumthang", "nh10-rangpo-gangtok"],
    lat: 27.6065,
    lng: 88.6458,
    elevationM: 1790,
    hoursNote: "Daylight only (intermittent stock)",
    networkNote: "Weak signal; intermittent outage.",
    fieldTip:
      "Do not count on stock above Mangan; ensure Gangtok or Mangan departure tanks are completely full for Lachen or Lachung.",
  },
  {
    id: "dz_teesta_gorge",
    name: "Teesta Gorge (Sevoke-Kalijhora-Rambi) Dead Zone",
    category: "dead_zone",
    corridor: "NH10 / Teesta Gorge",
    corridorIds: ["nh10-rangpo-gangtok", "nh10-teesta-kalimpong"],
    lat: 26.948,
    lng: 88.451,
    elevationM: 210,
    hoursNote: "Continuous terrain shadow",
    networkNote: "Extended 4G/data blackout along steep river canyon bends.",
    fieldTip:
      "Download offline corridor map pack and Field Dossier before Sevoke; dial 112 for emergency roaming if stranded.",
  },
  {
    id: "dz_kurseong_sonada",
    name: "Kurseong-Sonada Fog Pocket",
    category: "dead_zone",
    corridor: "Rohini / NH110 Darjeeling",
    corridorIds: ["rohini-corridor", "nh110-tindharia"],
    lat: 26.9585,
    lng: 88.268,
    elevationM: 1950,
    hoursNote: "All day (worst in monsoon & winter fog)",
    networkNote: "Intermittent data drops along shaded hairpin forests.",
    fieldTip:
      "Keep headlights on low beam and rely on cached offline map tiles between Kurseong and Ghoom.",
  },
  {
    id: "dz_lava_rishyap_ridge",
    name: "Lava-Rishyap Forest Ridge Dead Zone",
    category: "dead_zone",
    corridor: "Lava-Gorubathan / Upper Ridge",
    corridorIds: ["lava-gorubathan", "monsong-rangpo-upper"],
    lat: 27.098,
    lng: 88.656,
    elevationM: 2300,
    hoursNote: "Continuous forest canopy shadow",
    networkNote: "No reliable data; sparse voice on upper ridges only.",
    fieldTip:
      "Share homestay address and arrival window with family before leaving Kalimpong or Gorubathan.",
  },
  {
    id: "dz_chungthang_lachen",
    name: "Chungthang-Lachen Valley Gorge Dead Zone",
    category: "dead_zone",
    corridor: "Gangtok-Lachung / North Sikkim",
    corridorIds: ["gangtok_lachung_yumthang"],
    lat: 27.674,
    lng: 88.602,
    elevationM: 2350,
    hoursNote: "Continuous canyon dead zone",
    networkNote:
      "Zero mobile data along most river gorges; intermittent BSNL voice only.",
    fieldTip:
      "Switch phone to Battery-Saver Trail Mode and use pre-saved offline SOS coordinates if delayed.",
  },
  {
    id: "dz_tumlong_mangan",
    name: "Tumlong-Mangan Slide Stretch Dead Zone",
    category: "dead_zone",
    corridor: "NH10 / North Sikkim Highway",
    corridorIds: ["nh10-rangpo-gangtok", "gangtok_lachung_yumthang"],
    lat: 27.419,
    lng: 88.575,
    elevationM: 1350,
    hoursNote: "Continuous hillside shadow",
    networkNote:
      "Frequent signal drops between Phodong and Mangan slide bends.",
    fieldTip:
      "Log expenses offline in Crew Hub; updates sync automatically once reaching Mangan or Gangtok.",
  },
] as const;

export function filterMicroWaypoints(
  entries: readonly MicroWaypointEntry[],
  filter: MicroWaypointFilter
): MicroWaypointEntry[] {
  const category = filter.category ?? "all";
  const query = (filter.query ?? "").trim().toLowerCase();

  return entries.filter((entry) => {
    if (category !== "all" && entry.category !== category) {
      return false;
    }
    if (query.length === 0) {
      return true;
    }
    const haystack = [
      entry.name,
      entry.category.replace("_", " "),
      entry.corridor,
      entry.corridorIds.join(" "),
      entry.hoursNote,
      entry.networkNote,
      entry.fieldTip,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}
