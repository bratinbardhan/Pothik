import { generateUpiQrSvg } from "./qrSvg.js";

const UPI_VPA_RE = /^[a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63}$/;
const MAX_PAYEE_LENGTH = 50;
const MAX_NOTE_LENGTH = 60;

/**
 * Trims and lowercases a UPI ID without storing or transmitting it.
 */
export function normalizeUpiVpa(raw) {
  return String(raw ?? "").trim().toLowerCase();
}

/**
 * Validates realistic UPI handle syntax (e.g. name@okaxis, handle@ybl).
 */
export function validateUpiVpa(raw) {
  const original = String(raw ?? "").trim();
  const normalized = normalizeUpiVpa(raw);

  if (!normalized) {
    return {
      valid: false,
      normalized: "",
      error: "Enter a UPI ID such as name@okaxis or name@ybl.",
    };
  }

  if (/\s/.test(original)) {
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
      error: "Include one @ sign, such as name@okaxis.",
    };
  }

  if (normalized.includes("..")) {
    return {
      valid: false,
      normalized,
      error: "Remove repeated dots from the UPI ID.",
    };
  }

  if (!UPI_VPA_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Enter a valid UPI ID such as name@okaxis or name@ybl.",
    };
  }

  return { valid: true, normalized, error: null };
}

function sanitizeField(value, maxLen, fallback) {
  const cleaned = String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen).trim() || fallback;
}

/**
 * Builds a canonical INR `upi://pay?...` deep-link strictly in memory.
 * Never includes any UPI ID inside the settlement note (`tn`).
 */
export function buildUpiPayUri({
  vpa,
  payeeName = "Crew Member",
  amountInr,
  note = "Pothik Trip Split",
} = {}) {
  const vpaCheck = validateUpiVpa(vpa);
  if (!vpaCheck.valid) return null;

  const numAmount = Number(amountInr);
  if (!Number.isFinite(numAmount) || numAmount <= 0) return null;

  const formattedAmount = numAmount.toFixed(2);
  if (Number(formattedAmount) <= 0) return null;

  const cleanPayee = sanitizeField(payeeName, MAX_PAYEE_LENGTH, "Crew Member");
  const strippedNote = String(note ?? "").replace(/\S+@\S+/g, "").trim();
  const cleanNote = sanitizeField(strippedNote, MAX_NOTE_LENGTH, "Pothik Trip Split");

  const query = [
    ["pa", vpaCheck.normalized],
    ["pn", cleanPayee],
    ["am", formattedAmount],
    ["cu", "INR"],
    ["tn", cleanNote],
  ]
    .map(([key, val]) => `${key}=${encodeURIComponent(val)}`)
    .join("&");

  return `upi://pay?${query}`;
}

function ensureSvgNamespace(svgMarkup) {
  if (typeof svgMarkup !== "string") return null;
  if (/^<svg\b[^>]*\bxmlns=/i.test(svgMarkup)) {
    return svgMarkup;
  }
  return svgMarkup.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

/**
 * Produces a sanitized offline inline SVG QR string using Pothik's local `qrSvg.js` wrapper.
 */
export function buildUpiQrSvg(upiUri, { size = 224 } = {}) {
  const rawSvg = generateUpiQrSvg(upiUri, { size });
  if (!rawSvg) return null;
  return ensureSvgNamespace(rawSvg);
}

/**
 * Produces a safe `data:image/svg+xml` URI for rendering the offline QR inside an `<img>` element.
 */
export function buildUpiQrDataUri(upiUri, { size = 224 } = {}) {
  const svg = buildUpiQrSvg(upiUri, { size });
  if (!svg) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
