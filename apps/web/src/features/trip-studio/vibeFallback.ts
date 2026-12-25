import type { DietPreference, TravelerProfile } from "@/api/types";

export interface ParsedLocalVibe {
  origin?: string;
  destination?: string;
  days?: number;
  travelers?: number;
  budgetInr?: number;
  profile?: TravelerProfile;
  diet?: DietPreference;
  travelMonth?: number;
}

interface PlaceAliasEntry {
  readonly canonical: string;
  readonly aliases: readonly string[];
}

const ORIGIN_ALIASES: readonly PlaceAliasEntry[] = [
  { canonical: "NJP", aliases: ["new jalpaiguri", "njp"] },
  { canonical: "Bagdogra", aliases: ["bagdogra", "ixb"] },
  { canonical: "Siliguri", aliases: ["siliguri"] },
  { canonical: "Gangtok", aliases: ["gangtok"] },
  { canonical: "Darjeeling", aliases: ["darjeeling"] },
  { canonical: "Kalimpong", aliases: ["kalimpong"] },
  { canonical: "Kurseong", aliases: ["kurseong"] },
  { canonical: "Mirik", aliases: ["mirik"] },
] as const;

const DESTINATION_ALIASES: readonly PlaceAliasEntry[] = [
  {
    canonical: "Nathula Pass",
    aliases: ["nathula pass", "nathu la", "nathula"],
  },
  {
    canonical: "Gurudongmar",
    aliases: ["gurudongmar lake", "gurudongmar"],
  },
  { canonical: "Sandakphu", aliases: ["sandakphu", "phalut"] },
  { canonical: "Darjeeling", aliases: ["darjeeling", "ghoom"] },
  { canonical: "Gangtok", aliases: ["gangtok"] },
  { canonical: "Kalimpong", aliases: ["kalimpong"] },
  { canonical: "Mirik", aliases: ["mirik"] },
  { canonical: "Kurseong", aliases: ["kurseong"] },
  { canonical: "Lava", aliases: ["lava", "rishyap", "rishop"] },
  { canonical: "Lataguri", aliases: ["lataguri", "dooars", "gorumara"] },
  { canonical: "Pelling", aliases: ["pelling"] },
  { canonical: "Namchi", aliases: ["namchi"] },
  { canonical: "Lachung", aliases: ["lachung", "yumthang"] },
  { canonical: "Lachen", aliases: ["lachen"] },
] as const;

const MONTH_PATTERNS: ReadonlyArray<{ month: number; pattern: RegExp }> = [
  { month: 1, pattern: /\b(?:january|jan)\b/i },
  { month: 2, pattern: /\b(?:february|feb)\b/i },
  { month: 3, pattern: /\b(?:march|mar)\b/i },
  { month: 4, pattern: /\b(?:april|apr)\b/i },
  { month: 5, pattern: /\bmay\b/i },
  { month: 6, pattern: /\b(?:june|jun)\b/i },
  { month: 7, pattern: /\b(?:july|jul)\b/i },
  { month: 8, pattern: /\b(?:august|aug)\b/i },
  { month: 9, pattern: /\b(?:september|sept|sep)\b/i },
  { month: 10, pattern: /\b(?:october|oct)\b/i },
  { month: 11, pattern: /\b(?:november|nov)\b/i },
  { month: 12, pattern: /\b(?:december|dec)\b/i },
] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function extractOrigin(prompt: string): {
  origin?: string;
  maskedPrompt: string;
} {
  for (const entry of ORIGIN_ALIASES) {
    for (const alias of entry.aliases) {
      const regex = new RegExp(`\\bfrom\\s+${escapeRegex(alias)}\\b`, "i");
      const match = regex.exec(prompt);
      if (match) {
        return {
          origin: entry.canonical,
          maskedPrompt:
            prompt.slice(0, match.index) +
            " ".repeat(match[0].length) +
            prompt.slice(match.index + match[0].length),
        };
      }
    }
  }
  return { maskedPrompt: prompt };
}

function extractDestination(maskedPrompt: string): string | undefined {
  for (const entry of DESTINATION_ALIASES) {
    for (const alias of entry.aliases) {
      const regex = new RegExp(`\\b${escapeRegex(alias)}\\b`, "i");
      if (regex.test(maskedPrompt)) {
        return entry.canonical;
      }
    }
  }
  return undefined;
}

function extractBudgetInr(prompt: string): number | undefined {
  const kMatch =
    /\b(?:(?:inr|rs\.?|under|budget|around|below|max|within)\s+)?(\d{1,3}(?:\.\d+)?)\s*k\b/i.exec(
      prompt
    );
  if (kMatch && kMatch[1] !== undefined) {
    const num = Number.parseFloat(kMatch[1]);
    if (Number.isFinite(num) && num > 0) {
      return clampInt(num * 1000, 3000, 500000);
    }
  }

  const amountMatch =
    /\b(?:(?:inr|rs\.?|under|budget|around|below|max|within)\s+)?(\d{1,3}(?:,\d{3})+|\d{4,6})\b/i.exec(
      prompt
    );
  if (amountMatch && amountMatch[1] !== undefined) {
    const raw = amountMatch[1].replace(/,/g, "");
    const num = Number.parseInt(raw, 10);
    if (Number.isFinite(num) && num >= 1000) {
      return clampInt(num, 3000, 500000);
    }
  }

  return undefined;
}

function extractProfile(prompt: string): TravelerProfile | undefined {
  if (/\b(?:senior|seniors|parents|elderly|grandparents|retired)\b/i.test(prompt)) {
    return "Seniors";
  }
  if (/\b(?:family|families|kids|children|child|toddler)\b/i.test(prompt)) {
    return "Family";
  }
  if (/\b(?:friends|backpack|backpackers|youth|college|solo|buddies|mates)\b/i.test(prompt)) {
    return "Youth";
  }
  return undefined;
}

function extractDiet(prompt: string): DietPreference | undefined {
  if (/\b(?:non[\s-]?veg|nonvegetarian)\b/i.test(prompt)) {
    return "Non-Veg";
  }
  if (/\b(?:pure\s+veg|veg|vegetarian)\b/i.test(prompt)) {
    return "Veg";
  }
  if (/\b(?:regional|local\s+food|sikkimese|bengali\s+food)\b/i.test(prompt)) {
    return "Regional";
  }
  return undefined;
}

function extractTravelMonth(prompt: string): number | undefined {
  for (const item of MONTH_PATTERNS) {
    if (item.pattern.test(prompt)) {
      return item.month;
    }
  }
  return undefined;
}

export function parseVibePromptLocally(prompt: string): ParsedLocalVibe {
  const cleaned = prompt.trim().replace(/\s+/g, " ");
  if (cleaned.length === 0) {
    return {};
  }

  const parsed: ParsedLocalVibe = {};

  const { origin, maskedPrompt } = extractOrigin(cleaned);
  if (origin) {
    parsed.origin = origin;
  }

  const destination = extractDestination(maskedPrompt);
  if (destination) {
    parsed.destination = destination;
  }

  const daysMatch = /\b(\d{1,2})\s*(?:days?|d|nights?)\b/i.exec(cleaned);
  if (daysMatch && daysMatch[1] !== undefined) {
    const val = Number.parseInt(daysMatch[1], 10);
    if (Number.isFinite(val) && val > 0) {
      parsed.days = clampInt(val, 1, 14);
    }
  }

  const travelersMatch =
    /\b(\d{1,2})\s*(?:people|pax|friends|adults|travelers|travellers|members|persons|guests)\b/i.exec(
      cleaned
    );
  if (travelersMatch && travelersMatch[1] !== undefined) {
    const val = Number.parseInt(travelersMatch[1], 10);
    if (Number.isFinite(val) && val > 0) {
      parsed.travelers = clampInt(val, 1, 16);
    }
  }

  const budgetInr = extractBudgetInr(cleaned);
  if (budgetInr !== undefined) {
    parsed.budgetInr = budgetInr;
  }

  const profile = extractProfile(cleaned);
  if (profile) {
    parsed.profile = profile;
  }

  const diet = extractDiet(cleaned);
  if (diet) {
    parsed.diet = diet;
  }

  const travelMonth = extractTravelMonth(cleaned);
  if (travelMonth !== undefined) {
    parsed.travelMonth = travelMonth;
  }

  return parsed;
}
