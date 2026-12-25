export interface EmergencyHelpline {
  readonly id: string;
  readonly label: string;
  readonly number: string;
  readonly scope: string;
  readonly note: string;
}

export interface TraumaHospitalHub {
  readonly id: string;
  readonly name: string;
  readonly town: string;
  readonly state: "West Bengal" | "Sikkim";
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number;
  readonly note: string;
}

export interface OriginHubReference {
  readonly id: string;
  readonly label: string;
  readonly aliases: readonly string[];
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number;
}

export const EMERGENCY_HELPLINES: readonly EmergencyHelpline[] = [
  {
    id: "erss-112",
    label: "National Emergency Response (ERSS)",
    number: "112",
    scope: "Police, Fire & Medical",
    note: "Works across weak roaming signal in North Bengal and Sikkim.",
  },
  {
    id: "ambulance-108",
    label: "Regional Ambulance & Trauma",
    number: "108",
    scope: "West Bengal & Sikkim",
    note: "24x7 emergency ambulance dispatch and hospital triage.",
  },
  {
    id: "sdma-1070",
    label: "State Disaster Management",
    number: "1070",
    scope: "Landslide & Severe Weather",
    note: "Control room for NH10 slides, flash floods, and road blocks.",
  },
  {
    id: "deoc-1077",
    label: "District Emergency Operations",
    number: "1077",
    scope: "Darjeeling / Kalimpong / Gangtok",
    note: "Local hill district relief desk for stranded travelers.",
  },
  {
    id: "highway-1073",
    label: "Highway & Corridor Emergency",
    number: "1073",
    scope: "NH10 & Arterial Highways",
    note: "Traffic rescue coordination and breakdown clearance.",
  },
] as const;

export const TRAUMA_HOSPITAL_HUBS: readonly TraumaHospitalHub[] = [
  {
    id: "hosp_nbmch_siliguri",
    name: "North Bengal Medical College & Hospital",
    town: "Siliguri",
    state: "West Bengal",
    lat: 26.6878,
    lng: 88.3935,
    elevationM: 122,
    note: "24x7 tertiary referral and trauma hospital near Siliguri and Matigara.",
  },
  {
    id: "hosp_darjeeling_eden",
    name: "Darjeeling District Hospital (Eden Hospital)",
    town: "Darjeeling",
    state: "West Bengal",
    lat: 27.0442,
    lng: 88.2635,
    elevationM: 2042,
    note: "24x7 district hospital near Chowk Bazaar for hill emergencies and oxygen.",
  },
  {
    id: "hosp_kurseong_sdh",
    name: "Kurseong Sub-Divisional Hospital",
    town: "Kurseong",
    state: "West Bengal",
    lat: 26.881,
    lng: 88.2805,
    elevationM: 1458,
    note: "24x7 hill emergency (0354-2344222) along NH110.",
  },
  {
    id: "hosp_kalimpong_district",
    name: "Kalimpong District Hospital",
    town: "Kalimpong",
    state: "West Bengal",
    lat: 27.0622,
    lng: 88.467,
    elevationM: 1250,
    note: "24x7 emergency above Damber Chowk serving NH10 and Lava-Rishyap bypass.",
  },
  {
    id: "hosp_stnm_gangtok",
    name: "STNM Hospital (Sochakgang)",
    town: "Gangtok",
    state: "Sikkim",
    lat: 27.3452,
    lng: 88.6185,
    elevationM: 1650,
    note: "24x7 multi-specialty emergency (03592-202049); primary AMS referral.",
  },
  {
    id: "hosp_malbazar_ssh",
    name: "Malbazar Super Speciality Hospital",
    town: "Malbazar",
    state: "West Bengal",
    lat: 26.8712,
    lng: 88.7381,
    elevationM: 135,
    note: "24x7 emergency serving Chalsa, Lataguri, Gorumara, and Gorubathan.",
  },
  {
    id: "hosp_mangan_district",
    name: "Mangan District Hospital",
    town: "Mangan",
    state: "Sikkim",
    lat: 27.5094,
    lng: 88.5322,
    elevationM: 1220,
    note: "District stabilization hub serving Chungthang, Lachen, and Lachung.",
  },
] as const;

export const ORIGIN_HUB_REFERENCES: readonly OriginHubReference[] = [
  {
    id: "siliguri",
    label: "Siliguri / NJP",
    aliases: ["siliguri", "njp", "new jalpaiguri", "junction"],
    lat: 26.7271,
    lng: 88.3953,
    elevationM: 122,
  },
  {
    id: "bagdogra",
    label: "Bagdogra (IXB)",
    aliases: ["bagdogra", "ixb", "airport"],
    lat: 26.6812,
    lng: 88.3286,
    elevationM: 126,
  },
  {
    id: "darjeeling",
    label: "Darjeeling",
    aliases: ["darjeeling", "ghoom", "chowrasta"],
    lat: 27.041,
    lng: 88.2663,
    elevationM: 2042,
  },
  {
    id: "kurseong",
    label: "Kurseong",
    aliases: ["kurseong"],
    lat: 26.8821,
    lng: 88.2789,
    elevationM: 1458,
  },
  {
    id: "mirik",
    label: "Mirik",
    aliases: ["mirik", "sumendu"],
    lat: 26.8886,
    lng: 88.1818,
    elevationM: 1495,
  },
  {
    id: "kalimpong",
    label: "Kalimpong",
    aliases: ["kalimpong", "deolo"],
    lat: 27.0589,
    lng: 88.4694,
    elevationM: 1250,
  },
  {
    id: "lava",
    label: "Lava / Rishyap",
    aliases: ["lava", "rishyap", "rishop"],
    lat: 27.0875,
    lng: 88.6596,
    elevationM: 2350,
  },
  {
    id: "lataguri",
    label: "Lataguri (Dooars)",
    aliases: ["lataguri", "gorumara", "dooars", "chalsa", "malbazar"],
    lat: 26.7065,
    lng: 88.7658,
    elevationM: 105,
  },
  {
    id: "gangtok",
    label: "Gangtok",
    aliases: ["gangtok", "mg marg", "rangpo"],
    lat: 27.3314,
    lng: 88.6138,
    elevationM: 1650,
  },
  {
    id: "pelling",
    label: "Pelling",
    aliases: ["pelling", "namchi", "ravangla"],
    lat: 27.3198,
    lng: 88.24,
    elevationM: 2150,
  },
  {
    id: "mangan",
    label: "Mangan",
    aliases: ["mangan", "chungthang"],
    lat: 27.5094,
    lng: 88.5322,
    elevationM: 1220,
  },
  {
    id: "lachung",
    label: "Lachung",
    aliases: ["lachung", "yumthang"],
    lat: 27.6891,
    lng: 88.743,
    elevationM: 2700,
  },
  {
    id: "lachen",
    label: "Lachen",
    aliases: ["lachen", "gurudongmar"],
    lat: 27.7167,
    lng: 88.5577,
    elevationM: 2750,
  },
] as const;

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  latA: number,
  lngA: number,
  latB: number,
  lngB: number
): number {
  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);
  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(toRadians(latA)) *
      Math.cos(toRadians(latB)) *
      sinHalfLng *
      sinHalfLng;
  const clamped = Math.min(1, Math.max(0, h));
  const c = 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
  return EARTH_RADIUS_KM * c;
}

export function findNearestTraumaHospital(
  lat: number,
  lng: number
): { hospital: TraumaHospitalHub; distanceKm: number } {
  const firstHospital = TRAUMA_HOSPITAL_HUBS[0];
  if (!firstHospital) {
    throw new Error("Regional hospital directory is empty.");
  }

  let bestHospital: TraumaHospitalHub = firstHospital;
  let bestDistance = haversineDistanceKm(
    lat,
    lng,
    firstHospital.lat,
    firstHospital.lng
  );

  for (let i = 1; i < TRAUMA_HOSPITAL_HUBS.length; i += 1) {
    const candidate = TRAUMA_HOSPITAL_HUBS[i];
    if (!candidate) {
      continue;
    }
    const distance = haversineDistanceKm(
      lat,
      lng,
      candidate.lat,
      candidate.lng
    );
    if (distance < bestDistance) {
      bestDistance = distance;
      bestHospital = candidate;
    }
  }

  return {
    hospital: bestHospital,
    distanceKm: Math.round(bestDistance * 10) / 10,
  };
}

export function resolveOriginHubReference(
  placeName: string
): OriginHubReference {
  const cleaned = placeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const padded = ` ${cleaned} `;

  for (const hub of ORIGIN_HUB_REFERENCES) {
    for (const alias of hub.aliases) {
      if (cleaned === alias || padded.includes(` ${alias} `)) {
        return hub;
      }
    }
  }

  return ORIGIN_HUB_REFERENCES[0] as OriginHubReference;
}
