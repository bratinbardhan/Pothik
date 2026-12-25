import type {
  CheckpostStep,
  NationalityType,
  PermitAlertItem,
  PermitDocumentRequirement,
  PermitEvaluationRequest,
  PermitEvaluationResponse,
  PermitStatusLevel,
  WeekdayName,
} from "@/api/types";

export interface PermitZoneChipOption {
  readonly id: string;
  readonly label: string;
  readonly destination: string;
  readonly tag: string;
}

export const PERMIT_QUICK_ZONES: readonly PermitZoneChipOption[] = [
  { id: "nathula", label: "Nathula Pass", destination: "Nathula Pass", tag: "PAP" },
  { id: "gurudongmar", label: "Gurudongmar", destination: "Gurudongmar", tag: "RAP" },
  { id: "lachung", label: "Lachung", destination: "Lachung", tag: "RAP" },
  { id: "gangtok", label: "Gangtok", destination: "Gangtok", tag: "WB-SK" },
  { id: "sandakphu", label: "Sandakphu", destination: "Sandakphu", tag: "Forest" },
  {
    id: "lataguri",
    label: "Lataguri (Dooars)",
    destination: "Lataguri (Dooars)",
    tag: "Safari",
  },
  { id: "darjeeling", label: "Darjeeling", destination: "Darjeeling", tag: "Open" },
  { id: "kalimpong", label: "Kalimpong", destination: "Kalimpong", tag: "Open" },
] as const;

export const NATIONALITY_OPTIONS: readonly {
  readonly value: NationalityType;
  readonly label: string;
}[] = [
  { value: "indian", label: "Indian Citizen" },
  { value: "foreign", label: "Foreign National" },
  { value: "oci_nri", label: "OCI / NRI" },
] as const;

export const WEEKDAY_OPTIONS: readonly WeekdayName[] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const LEAD_TIME_OPTIONS: readonly {
  readonly value: number;
  readonly label: string;
}[] = [
  { value: 12, label: "12h" },
  { value: 24, label: "24h" },
  { value: 48, label: "48h" },
  { value: 72, label: "72h+" },
] as const;

export const MONTH_OPTIONS: readonly {
  readonly value: number;
  readonly label: string;
  readonly shortLabel: string;
}[] = [
  { value: 1, label: "January", shortLabel: "Jan" },
  { value: 2, label: "February", shortLabel: "Feb" },
  { value: 3, label: "March", shortLabel: "Mar" },
  { value: 4, label: "April", shortLabel: "Apr" },
  { value: 5, label: "May", shortLabel: "May" },
  { value: 6, label: "June", shortLabel: "Jun" },
  { value: 7, label: "July", shortLabel: "Jul" },
  { value: 8, label: "August", shortLabel: "Aug" },
  { value: 9, label: "September", shortLabel: "Sep" },
  { value: 10, label: "October", shortLabel: "Oct" },
  { value: 11, label: "November", shortLabel: "Nov" },
  { value: 12, label: "December", shortLabel: "Dec" },
] as const;

interface FallbackZoneRule {
  zoneId: string;
  name: string;
  elevationM: number;
  permitCode: "PAP" | "RAP" | "ILP" | "FOREST_ENTRY";
  leadTimeHours: number;
  cutoffIst: string;
  closedWeekdays: readonly WeekdayName[];
  monsoonClosedMonths: readonly number[];
  monsoonWindow: string | null;
  handoffRequired: boolean;
  foreignEligible: boolean;
  aadhaarAcceptedIndian: boolean;
  feeIndian: number;
  feeForeign: number;
  authority: string;
  aliases: readonly string[];
  indianNote: string;
  foreignNote: string;
}

const WEEKDAY_FULL: Record<WeekdayName, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

const WB_SK_HANDOFF_NOTE =
  "West Bengal (WB) commercial cabs cannot run local Sikkim sightseeing. Allow a 45-minute WB-to-SK vehicle handoff at Rangpo or Melli checkpost, or hire an SK-registered cab from Siliguri SNT Stand.";

const FALLBACK_ZONES: readonly FallbackZoneRule[] = [
  {
    zoneId: "nathula_pass",
    name: "Nathula Pass",
    elevationM: 4310,
    permitCode: "PAP",
    leadTimeHours: 24,
    cutoffIst: "15:00",
    closedWeekdays: ["Mon", "Tue"],
    monsoonClosedMonths: [],
    monsoonWindow: null,
    handoffRequired: true,
    foreignEligible: false,
    aadhaarAcceptedIndian: false,
    feeIndian: 400,
    feeForeign: 0,
    authority:
      "Registered Gangtok tour operator via Sikkim Tourism Department (closed Mon/Tue)",
    aliases: ["nathula", "nathu la", "nathula pass"],
    indianNote:
      "Strictly closed every Monday and Tuesday. Snowfall or military movement can close the pass at short notice.",
    foreignNote:
      "Foreign nationals are NOT permitted to visit Nathula Pass. Plan Tsomgo Lake viewpoint under group RAP rules instead.",
  },
  {
    zoneId: "tsomgo_lake",
    name: "Tsomgo Lake & Baba Mandir",
    elevationM: 3753,
    permitCode: "PAP",
    leadTimeHours: 24,
    cutoffIst: "15:00",
    closedWeekdays: [],
    monsoonClosedMonths: [],
    monsoonWindow: null,
    handoffRequired: true,
    foreignEligible: true,
    aadhaarAcceptedIndian: false,
    feeIndian: 200,
    feeForeign: 400,
    authority:
      "Registered Gangtok tour operator filing via Sikkim Tourism Police Checkpost Desk",
    aliases: ["tsomgo", "changu", "changu lake", "tsomgo lake", "baba mandir"],
    indianNote:
      "Submit documents to a Gangtok-registered tour operator by 15:00 IST on the day prior to departure.",
    foreignNote:
      "Permitted to Tsomgo Lake only in groups of 2 or more via a registered Sikkim tour operator.",
  },
  {
    zoneId: "lachen_gurudongmar",
    name: "Lachen & Gurudongmar Lake",
    elevationM: 5430,
    permitCode: "RAP",
    leadTimeHours: 48,
    cutoffIst: "15:00",
    closedWeekdays: [],
    monsoonClosedMonths: [],
    monsoonWindow: null,
    handoffRequired: true,
    foreignEligible: false,
    aadhaarAcceptedIndian: false,
    feeIndian: 350,
    feeForeign: 0,
    authority:
      "Registered Gangtok tour operator with Lachen checkpost clearance (04:00-05:00 IST dispatch)",
    aliases: ["gurudongmar", "gurudongmar lake", "lachen", "thangu", "chopta valley"],
    indianNote:
      "Stage overnight in Gangtok (1,650m) and Lachen (2,750m) before the dawn ascent to Gurudongmar Lake (5,430m).",
    foreignNote:
      "Foreign nationals are restricted to Thangu and Chopta Valley (groups of 2+) and are NOT permitted up to Gurudongmar Lake.",
  },
  {
    zoneId: "lachung_yumthang",
    name: "Lachung & Yumthang Valley",
    elevationM: 3564,
    permitCode: "RAP",
    leadTimeHours: 48,
    cutoffIst: "15:00",
    closedWeekdays: [],
    monsoonClosedMonths: [],
    monsoonWindow: null,
    handoffRequired: true,
    foreignEligible: true,
    aadhaarAcceptedIndian: false,
    feeIndian: 300,
    feeForeign: 500,
    authority:
      "Registered Gangtok/North Sikkim tour operator and Mangan Police checkpost clearance",
    aliases: ["lachung", "yumthang", "yumthang valley", "zero point", "yumesamdong"],
    indianNote:
      "Overnight in Gangtok first and carry physical permit copies through the Mangan and Chungthang checkpoints.",
    foreignNote:
      "Allowed up to Yumthang Valley only in groups of 2 or more via registered operator; Zero Point is closed to foreign nationals.",
  },
  {
    zoneId: "sandakphu_singalila",
    name: "Singalila National Park / Sandakphu",
    elevationM: 3636,
    permitCode: "FOREST_ENTRY",
    leadTimeHours: 24,
    cutoffIst: "16:00",
    closedWeekdays: [],
    monsoonClosedMonths: [6, 7, 8, 9],
    monsoonWindow: "June 16 to September 15",
    handoffRequired: false,
    foreignEligible: true,
    aadhaarAcceptedIndian: true,
    feeIndian: 200,
    feeForeign: 400,
    authority:
      "Manebhanjan Singalila Forest Range Entry Counter and Land Rover Syndicate",
    aliases: ["sandakphu", "singalila", "tumling", "manebhanjan", "phalut"],
    indianNote:
      "National park closed June 16 to September 15; authorized 4x4 Land Rover/Bolero required on ridge track.",
    foreignNote:
      "Carry original Passport and valid Indian visa for SSB border checks along the India-Nepal ridge.",
  },
  {
    zoneId: "gorumara_dooars",
    name: "Gorumara / Lataguri National Park",
    elevationM: 105,
    permitCode: "FOREST_ENTRY",
    leadTimeHours: 24,
    cutoffIst: "15:30",
    closedWeekdays: [],
    monsoonClosedMonths: [6, 7, 8, 9],
    monsoonWindow: "June 16 to September 15",
    handoffRequired: false,
    foreignEligible: true,
    aadhaarAcceptedIndian: true,
    feeIndian: 150,
    feeForeign: 500,
    authority:
      "Lataguri Nature Interpretation Centre forest counter or WB Forest Dept portal",
    aliases: ["lataguri", "gorumara", "dooars", "murti", "chapramari", "chalsa"],
    indianNote:
      "Core jeep safari shifts run 06:00-09:00 IST and 14:00-17:00 IST; park closed June 16 to September 15.",
    foreignNote:
      "Higher foreign-national forest entry tariff applies at the Lataguri counter.",
  },
  {
    zoneId: "jaldapara_dooars",
    name: "Jaldapara National Park",
    elevationM: 100,
    permitCode: "FOREST_ENTRY",
    leadTimeHours: 24,
    cutoffIst: "15:30",
    closedWeekdays: [],
    monsoonClosedMonths: [6, 7, 8, 9],
    monsoonWindow: "June 16 to September 15",
    handoffRequired: false,
    foreignEligible: true,
    aadhaarAcceptedIndian: true,
    feeIndian: 150,
    feeForeign: 500,
    authority:
      "Madarihat Forest Range Counter or WB Forest Dept online booking portal",
    aliases: ["jaldapara", "madarihat", "holong"],
    indianNote:
      "Jeep shifts run 06:00-09:30 IST and 14:00-17:00 IST; park closed June 16 to September 15.",
    foreignNote:
      "Confirm foreign-visitor permit counter fees in INR cash ahead of the morning slot.",
  },
  {
    zoneId: "gangtok_pelling_general",
    name: "General Sikkim Entry (Gangtok, Pelling & Namchi)",
    elevationM: 1650,
    permitCode: "ILP",
    leadTimeHours: 0,
    cutoffIst: "19:00",
    closedWeekdays: [],
    monsoonClosedMonths: [],
    monsoonWindow: null,
    handoffRequired: true,
    foreignEligible: true,
    aadhaarAcceptedIndian: true,
    feeIndian: 0,
    feeForeign: 0,
    authority: "Rangpo or Melli State Border Tourism Checkpost Counter",
    aliases: ["gangtok", "pelling", "namchi", "mg marg", "ravangla", "rangpo", "melli"],
    indianNote:
      "No PAP required for Gangtok, Pelling, or Namchi town sightseeing, but WB commercial cabs must hand off at Rangpo or Melli.",
    foreignNote:
      "Free Inner Line Permit (ILP) issued on arrival at Rangpo or Melli checkpost (valid initially for 30 days).",
  },
];

const STANDARD_WB_TOWNS: Record<string, string> = {
  darjeeling: "Darjeeling",
  ghoom: "Darjeeling (Ghoom)",
  kurseong: "Kurseong",
  mirik: "Mirik",
  kalimpong: "Kalimpong",
  lava: "Lava",
  rishyap: "Rishyap",
  siliguri: "Siliguri",
  njp: "NJP / Siliguri",
  bagdogra: "Bagdogra (IXB)",
};

const SIKKIM_PROTECTED = new Set([
  "tsomgo_lake",
  "nathula_pass",
  "lachung_yumthang",
  "lachen_gurudongmar",
]);

const GROUP_RAP_ZONES = new Set(["tsomgo_lake", "lachung_yumthang"]);
const CHILD_ALERT_ZONES = new Set(["nathula_pass", "lachen_gurudongmar"]);
const DOOARS_ZONES = new Set(["gorumara_dooars", "jaldapara_dooars"]);

function cleanPlace(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getPermitLabel(code: string, isForeign: boolean): string {
  if (code === "PAP") return "Protected Area Permit (PAP)";
  if (code === "RAP") return "Restricted Area Permit (RAP)";
  if (code === "ILP") {
    return isForeign
      ? "Inner Line Permit (ILP / Foreign Entry)"
      : "Inner Line Permit (ILP)";
  }
  if (code === "FOREST_ENTRY") return "Forest Entry & Safari Permit";
  return "No Special Permit Needed";
}

function buildFallbackSteps(
  zoneId: string | null,
  isForeign: boolean,
  standardWb: boolean
): CheckpostStep[] {
  if (zoneId === "nathula_pass" || zoneId === "tsomgo_lake") {
    return [
      {
        order: 1,
        checkpoint_name: "Rangpo Checkpost (WB-SK Border)",
        location_note: "NH10 corridor; 06:00-19:00 IST recommended crossing window.",
        requirement: isForeign
          ? "WB-to-SK vehicle handoff plus Foreign National ILP stamping."
          : "WB-to-SK commercial cab handoff; keep original photo ID ready.",
      },
      {
        order: 2,
        checkpoint_name: "Gangtok Tourism / Agency Counter",
        location_note: "File through a registered Sikkim tour operator before 15:00 IST prior day.",
        requirement: isForeign
          ? "Submit Passport, valid Indian visa, ILP stamp, and 4 photos (groups of 2+ for Tsomgo)."
          : "Submit Voter ID, Passport, or Driving License with 2 photos and 2 photocopies.",
      },
      {
        order: 3,
        checkpoint_name: "3rd Mile Checkpost",
        location_note: "East Sikkim ascent checkpoint above Gangtok toward Tsomgo and Nathula.",
        requirement: "Present printed PAP permit copy and matching original ID for every traveler.",
      },
    ];
  }

  if (zoneId === "lachung_yumthang" || zoneId === "lachen_gurudongmar") {
    const branch =
      zoneId === "lachung_yumthang" ? "Lachung / Yumthang" : "Lachen / Gurudongmar";
    return [
      {
        order: 1,
        checkpoint_name: "Rangpo Checkpost (WB-SK Border)",
        location_note: "NH10 corridor; 06:00-19:00 IST recommended; buffer 45 mins.",
        requirement: isForeign
          ? "Complete WB-to-SK cab handoff and stamp free Sikkim ILP on arrival."
          : "Complete WB-to-SK cab handoff and keep non-Aadhaar photo ID accessible.",
      },
      {
        order: 2,
        checkpoint_name: "Gangtok Tour Operator Desk",
        location_note: "Submit 48 hours prior to departure; cutoff 15:00 IST.",
        requirement: isForeign
          ? "Registered operator files group RAP (2+ travelers) with Passport, visa, and 4 photos."
          : "Submit Voter ID, Passport, or Driving License with 2 photos and 2 copies.",
      },
      {
        order: 3,
        checkpoint_name: "Mangan Checkpost",
        location_note: "North Sikkim entry point; last reliable ATM and fuel stop before the gorge.",
        requirement: "Keep printed permit roster ready for police checkpoint logbook.",
      },
      {
        order: 4,
        checkpoint_name: "Chungthang Checkpost",
        location_note: `Daylight only (06:00-17:00 IST); fork toward ${branch}.`,
        requirement: "Mandatory physical permit verification before proceeding up the valley.",
      },
    ];
  }

  if (zoneId === "gangtok_pelling_general") {
    return [
      {
        order: 1,
        checkpoint_name: "Rangpo Checkpost (WB-SK Border)",
        location_note: "Primary NH10 gate for Gangtok and East Sikkim (06:00-19:00 IST).",
        requirement: isForeign
          ? "Stamp free Inner Line Permit (Passport, valid visa, 2 photos) and switch to SK cab."
          : "WB-to-SK commercial cab handoff (allow 45 mins); keep valid photo ID ready.",
      },
      {
        order: 2,
        checkpoint_name: "Melli Checkpost (WB-SK Border)",
        location_note: "Primary border gate for Pelling, Namchi, and West/South Sikkim (06:00-19:00 IST).",
        requirement: isForeign
          ? "Stamp free Inner Line Permit on arrival and switch to SK-registered vehicle."
          : "WB-to-SK commercial cab handoff (allow 45 mins); no PAP needed for town visits.",
      },
    ];
  }

  if (zoneId === "sandakphu_singalila") {
    return [
      {
        order: 1,
        checkpoint_name: "Manebhanjan Forest Gate",
        location_note: "06:00-16:00 IST (closed June 16 to September 15).",
        requirement: isForeign
          ? "Forest entry permit, Passport + visa check, mandatory guide slip, and 4x4 booking."
          : "Forest entry ticket, photo ID, mandatory guide slip, and Land Rover/4x4 booking.",
      },
      {
        order: 2,
        checkpoint_name: "Tumling Ridge SSB Checkpost",
        location_note: "India-Nepal ridge checkpost along the Sandakphu route.",
        requirement: isForeign
          ? "Original Passport and Indian visa inspection for border crossing checks."
          : "Original photo ID verification at the ridge entry point.",
      },
    ];
  }

  if (zoneId === "gorumara_dooars") {
    return [
      {
        order: 1,
        checkpoint_name: "Lataguri Nature Interpretation Centre",
        location_note: "Shifts: 06:00-09:00 IST and 14:00-17:00 IST (closed June 16 to September 15).",
        requirement: isForeign
          ? "Present original Passport with valid visa and pay foreign-visitor forest entry fee."
          : "Present original photo ID matching safari booking slot and vehicle roster.",
      },
    ];
  }

  if (zoneId === "jaldapara_dooars") {
    return [
      {
        order: 1,
        checkpoint_name: "Madarihat Forest Range Counter",
        location_note: "Shifts: 06:00-09:30 IST and 14:00-17:00 IST (closed June 16 to September 15).",
        requirement: isForeign
          ? "Arrive 30 minutes prior with original Passport, visa, and INR cash for entry tariff."
          : "Arrive 30 minutes prior with original photo ID matching safari reservation.",
      },
    ];
  }

  if (standardWb) {
    return [
      {
        order: 1,
        checkpoint_name: "Sevoke Traffic Check (Optional)",
        location_note: "Open North Bengal corridor; check weather alerts before heavy monsoon rain.",
        requirement: "No state entry permit or vehicle handoff required within West Bengal hills.",
      },
      {
        order: 2,
        checkpoint_name: "Hotel Check-In Registration",
        location_note: "Standard local arrival verification across Darjeeling and Kalimpong.",
        requirement: isForeign
          ? "Carry original Passport and valid Indian visa for standard hotel C-Form check-in."
          : "Standard government photo ID (Voter ID, Passport, Driving License, or Aadhaar).",
      },
    ];
  }

  return [
    {
      order: 1,
      checkpoint_name: "Nearest District or Forest Checkpost",
      location_note: "Unlisted hill town; verify route boundaries if crossing into Sikkim or sanctuaries.",
      requirement: isForeign
        ? "Carry original Passport and valid Indian visa at border or forest desks."
        : "Carry original government photo ID and confirm local forest gate hours.",
    },
  ];
}

function buildFallbackDocuments(
  zoneId: string | null,
  isForeign: boolean,
  eligible: boolean,
  permitRequired: boolean,
  includesChildUnder5: boolean
): PermitDocumentRequirement[] {
  if (!eligible) {
    return [];
  }

  const docs: PermitDocumentRequirement[] = [];
  if (zoneId !== null && SIKKIM_PROTECTED.has(zoneId)) {
    if (isForeign) {
      docs.push(
        {
          id: "passport-indian-visa",
          label: "Original Passport with Valid Indian Visa",
          mandatory: true,
          copies_per_person: 2,
          note: "Keep physical passport handy at Rangpo, Gangtok, and valley checkposts.",
        },
        {
          id: "sikkim-ilp-stamp",
          label: "Sikkim ILP Stamp (Rangpo or Melli)",
          mandatory: true,
          copies_per_person: 2,
          note: "Free entry stamp obtained at the WB-SK state border before filing RAP.",
        },
        {
          id: "passport-photos-foreign",
          label: "Passport-Size Color Photographs",
          mandatory: true,
          copies_per_person: 4,
          note: "Operators typically collect 4 prints per foreign traveler for checkpost logs.",
        }
      );
    } else {
      docs.push(
        {
          id: "non-aadhaar-photo-id",
          label: "Original Voter ID, Passport, or Driving License",
          mandatory: true,
          copies_per_person: 2,
          note: "Aadhaar card alone is NOT accepted for Sikkim protected-area permits.",
        },
        {
          id: "passport-photos-indian",
          label: "Passport-Size Color Photographs",
          mandatory: true,
          copies_per_person: 2,
          note: "Bring 2 clear color photographs per person for each permit application.",
        },
        {
          id: "operator-permit-copy",
          label: "Printed PAP/RAP Permit Copies",
          mandatory: true,
          copies_per_person: 2,
          note: "Printing access is scarce at Mangan, Chungthang, and 3rd Mile checkpoints.",
        }
      );
    }
  } else if (zoneId === "gangtok_pelling_general") {
    if (isForeign) {
      docs.push(
        {
          id: "passport-indian-visa",
          label: "Original Passport with Valid Indian Visa",
          mandatory: true,
          copies_per_person: 2,
          note: "Required to stamp the free Inner Line Permit at Rangpo or Melli.",
        },
        {
          id: "passport-photos-ilp",
          label: "Passport-Size Color Photographs",
          mandatory: true,
          copies_per_person: 2,
          note: "Attach to the checkpost ILP entry form on arrival.",
        }
      );
    } else {
      docs.push({
        id: "standard-photo-id",
        label: "Valid Government Photo ID",
        mandatory: true,
        copies_per_person: 1,
        note: "Needed for hotel check-in; bring Voter ID, Passport, or DL if adding Nathula or Lachung.",
      });
    }
  } else if (zoneId === "sandakphu_singalila") {
    if (isForeign) {
      docs.push(
        {
          id: "passport-indian-visa",
          label: "Original Passport with Valid Indian Visa",
          mandatory: true,
          copies_per_person: 2,
          note: "Inspected at Manebhanjan forest gate and SSB ridge posts.",
        },
        {
          id: "singalila-guide-slip",
          label: "Manebhanjan Forest Entry & Guide Slip",
          mandatory: true,
          copies_per_person: 1,
          note: "Licensed local guide and registered 4x4 are mandatory inside Singalila park.",
        }
      );
    } else {
      docs.push(
        {
          id: "singalila-photo-id",
          label: "Original Government Photo ID",
          mandatory: true,
          copies_per_person: 1,
          note: "Voter ID, Passport, Driving License, or Aadhaar accepted at Manebhanjan.",
        },
        {
          id: "singalila-guide-slip",
          label: "Forest Entry Ticket & Local Guide Slip",
          mandatory: true,
          copies_per_person: 1,
          note: "Issued at Manebhanjan counter; keep accessible for Tumling checks.",
        }
      );
    }
  } else if (zoneId !== null && DOOARS_ZONES.has(zoneId)) {
    docs.push(
      isForeign
        ? {
            id: "passport-indian-visa",
            label: "Original Passport with Valid Indian Visa",
            mandatory: true,
            copies_per_person: 1,
            note: "Higher foreign-visitor forest entry tariff applies at the range counter.",
          }
        : {
            id: "safari-booking-id",
            label: "Original Photo ID Matching Safari Slot",
            mandatory: true,
            copies_per_person: 1,
            note: "Counter staff match traveler names exactly against jeep safari tickets.",
          }
    );
  } else {
    docs.push({
      id: "travel-photo-id",
      label: isForeign
        ? "Original Passport with Valid Indian Visa"
        : "Original Government Photo ID",
      mandatory: true,
      copies_per_person: 1,
      note: isForeign
        ? "Standard documentation for hotel C-Form check-in across West Bengal."
        : "Accepted for hotels and open hill corridors across North Bengal.",
    });
  }

  if (includesChildUnder5 && permitRequired) {
    docs.push({
      id: "child-birth-certificate",
      label: "Child Birth Certificate or School Photo ID",
      mandatory: true,
      copies_per_person: 1,
      note: "Carry alongside an accompanying parent's primary government photo ID.",
    });
  }

  return docs;
}

/**
 * Pure deterministic offline fallback mirroring backend/engines/permit_engine.py
 * so travelers can verify permit rules cleanly in mountain dead zones.
 */
export function evaluatePermitFallback(
  req: PermitEvaluationRequest
): PermitEvaluationResponse {
  const nationality: NationalityType = req.nationality ?? "indian";
  const travelers = Math.max(1, Math.min(20, Math.round(req.travelers ?? 4)));
  const travelMonth = Math.max(1, Math.min(12, Math.round(req.travel_month ?? 11)));
  const travelWeekday: WeekdayName = req.travel_weekday ?? "Thu";
  const leadTimeHours = Math.max(0, Math.round(req.lead_time_hours ?? 48));
  const includesChildUnder5 = Boolean(req.includes_child_under_5);
  const isForeign = nationality === "foreign" || nationality === "oci_nri";

  const cleaned = cleanPlace(req.destination);
  const padded = ` ${cleaned} `;

  let matchedZone: FallbackZoneRule | null = null;
  let bestAliasLen = -1;
  for (const zone of FALLBACK_ZONES) {
    for (const alias of zone.aliases) {
      if (cleaned === alias || padded.includes(` ${alias} `)) {
        if (alias.length > bestAliasLen) {
          matchedZone = zone;
          bestAliasLen = alias.length;
        }
      }
    }
  }

  if (matchedZone === null) {
    let standardTown: string | null = null;
    for (const [alias, label] of Object.entries(STANDARD_WB_TOWNS)) {
      if (cleaned === alias || padded.includes(` ${alias} `)) {
        standardTown = label;
        break;
      }
    }

    const isKnownWb = standardTown !== null;
    return {
      currency: "INR",
      matched_zone_id: null,
      zone_name: isKnownWb
        ? `${standardTown} (North Bengal)`
        : req.destination.trim() || "Selected Destination",
      destination: req.destination,
      is_estimated_fallback: !isKnownWb,
      status: "no_permit",
      permit_code: "NONE",
      permit_label: isKnownWb
        ? "No Special Permit Needed"
        : "Unlisted Town (Verify Locally)",
      issuing_authority: isKnownWb
        ? "Not required for open West Bengal hill corridors"
        : "Confirm at nearest district or forest checkpost",
      minimum_lead_time_hours: 0,
      estimated_fee_per_person_inr: 0,
      estimated_total_fee_inr: 0,
      aadhaar_accepted: !isForeign,
      accepted_ids: isForeign
        ? ["Original Passport", "Valid Indian Visa"]
        : ["Voter ID", "Passport", "Driving License", "Aadhaar Card"],
      rejected_ids: isForeign ? ["Aadhaar Card", "Foreign Driving License"] : [],
      closed_weekdays: [],
      alerts: [],
      documents: buildFallbackDocuments(
        null,
        isForeign,
        true,
        false,
        includesChildUnder5
      ),
      checkpost_steps: buildFallbackSteps(null, isForeign, isKnownWb),
      wb_sk_handoff_note: null,
      summary_note: isKnownWb
        ? isForeign
          ? `${standardTown} needs no entry permit. Foreign nationals should carry Passport and valid Indian visa for standard hotel C-Form check-in.`
          : `No special entry permit is required for ${standardTown}. Carry a valid photo ID for hotel check-in.`
        : `${req.destination} is outside our verified permit directory. Verify locally if crossing into Sikkim or a protected forest.`,
    };
  }

  const eligible = isForeign ? matchedZone.foreignEligible : true;
  const permitRequired =
    matchedZone.zoneId === "gangtok_pelling_general" ? isForeign : true;
  const aadhaarAccepted = isForeign
    ? false
    : matchedZone.aadhaarAcceptedIndian;
  const permitCode = permitRequired ? matchedZone.permitCode : "NONE";
  const permitLabel = getPermitLabel(permitCode, isForeign);
  const feePerPerson =
    !eligible || !permitRequired
      ? 0
      : isForeign
        ? matchedZone.feeForeign
        : matchedZone.feeIndian;

  const alerts: PermitAlertItem[] = [];

  if (isForeign && !eligible) {
    alerts.push({
      code: "foreign_restricted_zone",
      severity: "alert",
      title: "Restricted for Foreign & OCI Travelers",
      message: `${matchedZone.name} is closed to foreign nationals and OCI cardholders under current Sikkim border access regulations.`,
      action_tip:
        matchedZone.zoneId === "nathula_pass"
          ? "Consider Tsomgo Lake viewpoint under a 2+ traveler group RAP instead."
          : "Foreign and OCI travelers may visit Thangu and Chopta Valley (groups of 2+) instead of Gurudongmar Lake.",
    });
  }

  if (isForeign && eligible && GROUP_RAP_ZONES.has(matchedZone.zoneId) && travelers < 2) {
    alerts.push({
      code: "foreign_solo_rap_rule",
      severity: "alert",
      title: "Minimum 2 Foreign Travelers Required",
      message: `${matchedZone.name} RAP permits for foreign and OCI nationals require a group of at least 2 travelers registered together.`,
      action_tip:
        "Add a co-traveler or join a registered Gangtok tour operator departure batch.",
    });
  }

  const isClosedWeekday = matchedZone.closedWeekdays.includes(travelWeekday);
  const fullWeekday = WEEKDAY_FULL[travelWeekday];
  if (isClosedWeekday) {
    const closedList = matchedZone.closedWeekdays
      .map((day) => WEEKDAY_FULL[day])
      .join(" and ");
    alerts.push({
      code: "nathula_closed_weekday",
      severity: "alert",
      title: `Closed on ${fullWeekday}`,
      message: `${matchedZone.name} is closed every ${closedList}. No permits are issued or honored on closed weekdays.`,
      action_tip: "Shift your pass visit to Wednesday through Sunday.",
    });
  }

  const isClosedMonsoon = matchedZone.monsoonClosedMonths.includes(travelMonth);
  if (isClosedMonsoon) {
    const monthLabel =
      MONTH_OPTIONS.find((item) => item.value === travelMonth)?.label ??
      `Month ${travelMonth}`;
    const partialNote =
      travelMonth === 6 || travelMonth === 9
        ? " This is a partial-closure month; confirm exact gate dates before booking."
        : "";
    alerts.push({
      code: DOOARS_ZONES.has(matchedZone.zoneId)
        ? "dooars_monsoon_closure"
        : "singalila_monsoon_closure",
      severity: "alert",
      title: "Monsoon Sanctuary Closure",
      message: `${matchedZone.name} closes annually for monsoon breeding from ${matchedZone.monsoonWindow}. ${monthLabel} falls inside the closure window.${partialNote}`,
      action_tip:
        "Plan forest safaris between October and May, or pick open hill towns such as Kalimpong or Darjeeling.",
    });
  }

  if (includesChildUnder5 && CHILD_ALERT_ZONES.has(matchedZone.zoneId)) {
    alerts.push({
      code: "child_under_5_restriction",
      severity: "alert",
      title: "Child Under 5 High-Altitude Alert",
      message: `${matchedZone.name} reaches ${matchedZone.elevationM.toLocaleString("en-US")}m. Children under 5 face severe hypoxia risk and are frequently denied clearance at upper checkpoints.`,
      action_tip:
        "Stay overnight below 2,800m or plan lower viewpoints such as Gangtok or Pelling.",
    });
  }

  if (SIKKIM_PROTECTED.has(matchedZone.zoneId) && !aadhaarAccepted) {
    alerts.push({
      code: "aadhaar_rejected",
      severity: "advisory",
      title: "Aadhaar Not Accepted",
      message: isForeign
        ? "Foreign and OCI travelers must present original Passport with valid Indian visa; Aadhaar is not accepted."
        : "Aadhaar card alone is rejected at Sikkim PAP/RAP counters. Carry original Voter ID, Passport, or Driving License.",
      action_tip:
        "Pack physical original IDs and at least 2 photocopies plus passport photographs per traveler.",
    });
  }

  if (
    permitRequired &&
    eligible &&
    matchedZone.leadTimeHours > 0 &&
    leadTimeHours < matchedZone.leadTimeHours
  ) {
    alerts.push({
      code: "short_lead_time",
      severity: "alert",
      title: "Submission Lead Time Too Short",
      message: `${matchedZone.name} requires at least ${matchedZone.leadTimeHours} hours of advance filing (daily cutoff ${matchedZone.cutoffIst} IST). You entered ${leadTimeHours} hours.`,
      action_tip: `Allow at least ${matchedZone.leadTimeHours} hours before departure or move the excursion to a later day.`,
    });
  }

  let status: PermitStatusLevel;
  if (isForeign && !eligible) {
    status = "restricted_entry";
  } else if (isClosedWeekday || isClosedMonsoon) {
    status = "closed_season";
  } else if (permitRequired) {
    status = "permit_required";
  } else {
    status = "no_permit";
  }

  const acceptedIds = isForeign
    ? SIKKIM_PROTECTED.has(matchedZone.zoneId)
      ? ["Original Passport", "Valid Indian Visa", "Sikkim ILP Stamp"]
      : ["Original Passport", "Valid Indian Visa"]
    : aadhaarAccepted
      ? ["Voter ID", "Passport", "Driving License", "Aadhaar Card"]
      : ["Voter ID", "Passport", "Driving License"];

  const rejectedIds = isForeign
    ? ["Aadhaar Card", "Foreign Driving License", "Photocopy-Only ID"]
    : aadhaarAccepted
      ? []
      : ["Aadhaar Card (alone)", "PAN Card", "Student ID"];

  const ociNote =
    nationality === "oci_nri"
      ? " OCI/foreign-passport travelers follow restricted-area rules; Indian-passport NRIs follow Indian citizen rules."
      : "";

  const baseNote = isForeign ? matchedZone.foreignNote : matchedZone.indianNote;
  const summaryNote =
    status === "restricted_entry"
      ? `Entry to ${matchedZone.name} is restricted for foreign nationals and OCI cardholders.${ociNote}`
      : status === "closed_season"
        ? `${matchedZone.name} is closed on the selected schedule (${isClosedWeekday ? fullWeekday : matchedZone.monsoonWindow}). Open-season fee band is INR ${feePerPerson} per person.${ociNote}`
        : status === "permit_required"
          ? `${permitLabel} required for ${matchedZone.name}. ${baseNote}${ociNote}`.trim()
          : `No advance entry permit is needed for ${matchedZone.name}. ${baseNote}`.trim();

  return {
    currency: "INR",
    matched_zone_id: matchedZone.zoneId,
    zone_name: matchedZone.name,
    destination: req.destination,
    is_estimated_fallback: false,
    status,
    permit_code: permitCode,
    permit_label: permitLabel,
    issuing_authority: matchedZone.authority,
    minimum_lead_time_hours: permitRequired ? matchedZone.leadTimeHours : 0,
    estimated_fee_per_person_inr: feePerPerson,
    estimated_total_fee_inr: feePerPerson * travelers,
    aadhaar_accepted: aadhaarAccepted,
    accepted_ids: acceptedIds,
    rejected_ids: rejectedIds,
    closed_weekdays: matchedZone.closedWeekdays.map((day) => WEEKDAY_FULL[day]),
    alerts,
    documents: buildFallbackDocuments(
      matchedZone.zoneId,
      isForeign,
      eligible,
      permitRequired,
      includesChildUnder5
    ),
    checkpost_steps: buildFallbackSteps(matchedZone.zoneId, isForeign, false),
    wb_sk_handoff_note: matchedZone.handoffRequired ? WB_SK_HANDOFF_NOTE : null,
    summary_note: summaryNote,
  };
}
