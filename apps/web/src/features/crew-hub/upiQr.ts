import QRCode from "qrcode-svg";

const STRICT_VPA_REGEX = /^[a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63}$/;
const MAX_PAYEE_LENGTH = 50;
const MAX_NOTE_LENGTH = 60;
const QR_SIZE_PX = 224;

export interface VpaValidationResult {
  valid: boolean;
  normalized: string;
  error: string | null;
}

export interface CanonicalUpiUriInput {
  vpa: string;
  payeeName: string;
  amountInr: number;
  note?: string;
}

export type UpiAppLauncher = (upiUri: string) => Promise<boolean> | boolean;

interface CapacitorLauncherWindow {
  Capacitor?: {
    Plugins?: {
      AppLauncher?: {
        openUrl?: (options: { url: string }) => Promise<{ completed?: boolean }>;
      };
    };
  };
}

let customUpiLauncher: UpiAppLauncher | null = null;

function stripControlChars(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += value.charAt(i);
    } else {
      out += " ";
    }
  }
  return out;
}

/**
 * Normalizes a transient receiver UPI ID strictly in memory.
 */
export function normalizeVpa(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Validates NPCI-style UPI handle syntax strictly in memory.
 */
export function validateVpa(raw: string): VpaValidationResult {
  const trimmed = raw.trim();
  const normalized = normalizeVpa(raw);

  if (normalized.length === 0) {
    return {
      valid: false,
      normalized: "",
      error: "Enter a valid UPI ID such as name@okaxis or 9876543210@ybl.",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalized,
      error: "Remove spaces from the UPI ID.",
    };
  }

  const atParts = normalized.split("@");
  if (atParts.length !== 2) {
    return {
      valid: false,
      normalized,
      error: "Enter a valid UPI ID such as name@okaxis or 9876543210@ybl.",
    };
  }

  if (normalized.includes("..")) {
    return {
      valid: false,
      normalized,
      error: "Remove repeated dots from the UPI ID.",
    };
  }

  if (!STRICT_VPA_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Enter a valid UPI ID such as name@okaxis or 9876543210@ybl.",
    };
  }

  return {
    valid: true,
    normalized,
    error: null,
  };
}

export function sanitizePayeeName(raw: string): string {
  const cleaned = stripControlChars(raw).replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) {
    return "Crew Member";
  }
  return cleaned.slice(0, MAX_PAYEE_LENGTH).trim() || "Crew Member";
}

export function sanitizeTransactionNote(raw: string): string {
  const withoutHandles = raw.replace(/\S*@\S*/g, " ");
  const cleaned = stripControlChars(withoutHandles)
    .replace(/[^a-zA-Z0-9 .,\-:/()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length === 0) {
    return "Pothik Crew Split";
  }
  return cleaned.slice(0, MAX_NOTE_LENGTH).trim() || "Pothik Crew Split";
}

/**
 * Builds a canonical INR NPCI payment URI strictly in transient memory.
 */
export function buildCanonicalUpiUri(input: CanonicalUpiUriInput): string {
  const check = validateVpa(input.vpa);
  if (!check.valid) {
    throw new Error(
      check.error ??
        "Enter a valid UPI ID such as name@okaxis or 9876543210@ybl."
    );
  }

  if (!Number.isFinite(input.amountInr) || input.amountInr <= 0) {
    throw new Error("Settlement amount must be greater than INR 0.00.");
  }

  const formattedAmount = input.amountInr.toFixed(2);
  if (Number(formattedAmount) <= 0) {
    throw new Error("Settlement amount must be greater than INR 0.00.");
  }

  const pn = sanitizePayeeName(input.payeeName);
  const tn = sanitizeTransactionNote(input.note ?? "Pothik Crew Split");

  const params: readonly [string, string][] = [
    ["pa", check.normalized],
    ["pn", pn],
    ["am", formattedAmount],
    ["cu", "INR"],
    ["tn", tn],
  ];
  const query = params
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");

  return `upi://pay?${query}`;
}

function assertSafeQrSvg(svgMarkup: string): string {
  const trimmed = svgMarkup.trim();
  if (!/^<svg\b/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    throw new Error("Could not generate a valid offline QR graphic.");
  }

  const forbiddenPatterns = [
    /<script\b/i,
    /javascript:/i,
    /\bon[a-z]+\s*=/i,
    /<foreignObject\b/i,
    /<image\b/i,
    /<use\b/i,
  ];
  for (const pattern of forbiddenPatterns) {
    if (pattern.test(trimmed)) {
      throw new Error("Generated QR graphic did not pass safety checks.");
    }
  }

  if (/^<svg\b[^>]*\bxmlns=/i.test(trimmed)) {
    return trimmed;
  }
  return trimmed.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

/**
 * Renders a 100% offline SVG QR code encoded as a safe data URI for <img> elements.
 */
export function generateOfflineUpiQrDataUri(upiUri: string): string {
  if (!upiUri.startsWith("upi://pay?")) {
    throw new Error("Invalid payment link for QR generation.");
  }

  const qr = new QRCode({
    content: upiUri,
    padding: 4,
    width: QR_SIZE_PX,
    height: QR_SIZE_PX,
    color: "#132625",
    background: "#FFFFFF",
    ecl: "M",
    join: true,
    xmlDeclaration: false,
    container: "svg-viewbox",
  });

  const safeSvg = assertSafeQrSvg(qr.svg());
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`;
}

/**
 * Registers an optional native launcher hook (wired by the mobile shell).
 */
export function registerUpiAppLauncher(launcher: UpiAppLauncher | null): void {
  customUpiLauncher = launcher;
}

/**
 * Attempts to launch the installed payment app through a registered hook or native bridge.
 */
export async function openUpiAppLink(upiUri: string): Promise<boolean> {
  if (!upiUri.startsWith("upi://pay?")) {
    return false;
  }

  if (customUpiLauncher) {
    try {
      return Boolean(await customUpiLauncher(upiUri));
    } catch {
      return false;
    }
  }

  if (typeof window === "undefined") {
    return false;
  }

  try {
    const capWindow = window as unknown as CapacitorLauncherWindow;
    const nativeOpenUrl = capWindow.Capacitor?.Plugins?.AppLauncher?.openUrl;
    if (typeof nativeOpenUrl === "function") {
      const result = await nativeOpenUrl({ url: upiUri });
      return result?.completed !== false;
    }
  } catch {
    return false;
  }

  return false;
}
