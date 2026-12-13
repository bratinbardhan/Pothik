import { useEffect } from "react";

const PROD_ORIGIN = "https://pothik-planner.vercel.app";
const DEFAULT_TITLE = "Pothik — Adaptive Hill & Local Travel Companion";
const DEFAULT_DESCRIPTION =
  "Plan honest-budget road trips across Siliguri, Darjeeling, Kalimpong, Dooars, and Sikkim with live hill corridors, 2D/3D mountain maps, Fair Meet-Up solving, and offline Trip Pass PDFs.";
const DEFAULT_OG_IMAGE = `${PROD_ORIGIN}/og-preview.png?v=3`;

function getCanonicalOrigin() {
  if (typeof window === "undefined") return PROD_ORIGIN;
  const origin = window.location.origin || "";
  if (
    origin.startsWith("https://") &&
    !origin.includes("localhost") &&
    !origin.includes("127.0.0.1")
  ) {
    return origin.replace(/\/+$/, "");
  }
  return PROD_ORIGIN;
}

function upsertMeta(selector, attrName, attrValue, content) {
  if (typeof document === "undefined") return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(href) {
  if (typeof document === "undefined") return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

export default function usePageMeta({
  title = "",
  description = "",
  path = "/",
  image = "",
  noindex = false,
} = {}) {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const fullTitle = title ? `${title} | Pothik` : DEFAULT_TITLE;
    const desc = description || DEFAULT_DESCRIPTION;
    const origin = getCanonicalOrigin();
    const cleanPath = path ? (path.startsWith("/") ? path : `/${path}`) : "/";
    const canonicalUrl = `${origin}${cleanPath}`;

    let resolvedImage = DEFAULT_OG_IMAGE;
    if (image) {
      resolvedImage = image.startsWith("http")
        ? image
        : `${origin}${image.startsWith("/") ? image : `/${image}`}`;
    }

    document.title = fullTitle;

    upsertMeta('meta[name="description"]', "name", "description", desc);
    upsertMeta(
      'meta[name="robots"]',
      "name",
      "robots",
      noindex ? "noindex, nofollow" : "index, follow"
    );
    upsertCanonical(canonicalUrl);

    upsertMeta('meta[property="og:title"]', "property", "og:title", fullTitle);
    upsertMeta('meta[property="og:description"]', "property", "og:description", desc);
    upsertMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    upsertMeta('meta[property="og:image"]', "property", "og:image", resolvedImage);
    upsertMeta(
      'meta[property="og:image:secure_url"]',
      "property",
      "og:image:secure_url",
      resolvedImage
    );

    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", fullTitle);
    upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", desc);
    upsertMeta('meta[name="twitter:url"]', "name", "twitter:url", canonicalUrl);
    upsertMeta('meta[name="twitter:image"]', "name", "twitter:image", resolvedImage);
  }, [title, description, path, image, noindex]);
}
