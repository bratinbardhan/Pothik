import { useEffect } from "react";

const DEFAULT_TITLE = "Pothik — Adaptive Hill & Local Travel Companion";
const DEFAULT_DESCRIPTION =
  "Plan honest-budget trips across Siliguri, Darjeeling, Kalimpong, Dooars, and Sikkim with live hill corridors, 2D/3D mountain maps, Fair Meet-Up solving, and offline Trip Pass PDFs.";

function upsertMeta(selector, attrName, attrValue, content) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function upsertLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", rel);
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

/**
 * Dynamically updates document title, social share metadata, canonical link,
 * and robots directives for each client-side route.
 */
export function usePageMeta({ title, description, path, noindex = false } = {}) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const resolvedTitle = title ? `${title} | Pothik` : DEFAULT_TITLE;
    const resolvedDescription = description || DEFAULT_DESCRIPTION;
    const rawPath = path || window.location.pathname || "/";
    const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const resolvedUrl = `${window.location.origin}${normalizedPath}`;
    const robotsDirective = noindex ? "noindex, nofollow" : "index, follow";

    document.title = resolvedTitle;
    upsertMeta('meta[name="description"]', "name", "description", resolvedDescription);
    upsertMeta('meta[property="og:title"]', "property", "og:title", resolvedTitle);
    upsertMeta('meta[property="og:description"]', "property", "og:description", resolvedDescription);
    upsertMeta('meta[property="og:url"]', "property", "og:url", resolvedUrl);
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", resolvedTitle);
    upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", resolvedDescription);
    upsertMeta('meta[name="robots"]', "name", "robots", robotsDirective);
    upsertLink("canonical", resolvedUrl);
  }, [title, description, path, noindex]);
}

export default usePageMeta;
