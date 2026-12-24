import QRCodeModule from "qrcode-svg";

const QRCode =
  typeof QRCodeModule === "function" ? QRCodeModule : QRCodeModule?.default;

const DEFAULT_INK = "#132625";
const DEFAULT_BG = "#FBF9F4";
const SAFE_SIZE_MIN = 120;
const SAFE_SIZE_MAX = 512;
const MAX_URI_LENGTH = 900;

function normalizeSize(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 220;
  return Math.max(SAFE_SIZE_MIN, Math.min(SAFE_SIZE_MAX, Math.round(num)));
}

function sanitizeInlineSvg(rawSvg) {
  if (typeof rawSvg !== "string") return null;
  const trimmed = rawSvg.trim();
  if (!trimmed.startsWith("<svg") || !trimmed.endsWith("</svg>")) return null;
  if (/<script\b|javascript:|on[a-z]+\s*=|<foreignObject\b|<image\b|<use\b/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Generates an offline, inline SVG QR code for client-side `upi://pay?...` links.
 * Uses Pothik's canonical deep pine-slate (#132625) on warm ivory (#FBF9F4).
 * Returns null safely on invalid input or encoding errors.
 */
export function generateUpiQrSvg(upiUri, { size = 220 } = {}) {
  if (typeof upiUri !== "string" || typeof QRCode !== "function") return null;
  const cleanUri = upiUri.trim();
  if (!cleanUri || cleanUri.length > MAX_URI_LENGTH) return null;
  if (!/^upi:\/\/pay\?/i.test(cleanUri)) return null;

  const safeSize = normalizeSize(size);
  try {
    const qr = new QRCode({
      content: cleanUri,
      padding: 2,
      width: safeSize,
      height: safeSize,
      color: DEFAULT_INK,
      background: DEFAULT_BG,
      ecl: "M",
      join: true,
      pretty: false,
      xmlDeclaration: false,
      container: "svg-viewbox",
    });
    return sanitizeInlineSvg(qr.svg());
  } catch {
    return null;
  }
}

export default generateUpiQrSvg;
