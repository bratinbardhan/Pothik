import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { usePreferences } from "../context/PreferencesContext";

const DEFAULT_CENTER = [26.92, 88.38];

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveActiveRoute(routes = [], activeRouteId = "") {
  const list = Array.isArray(routes) ? routes : [];
  const open = list.filter((r) => !r.blocked);
  return (
    open.find((r) => r.id === activeRouteId) ||
    open.find((r) => r.is_recommended) ||
    open[0] ||
    null
  );
}

export default function PothikMap({
  options = [],
  selectedOption = null,
  onSelectOption,
  routePlan = null,
  routes = [],
  activeRouteId = "",
  onSelectRouteId,
  enroutePins = [],
  liveLocation = null,
  focusedStay = null,
  meetupResult = null,
  activeSos = null,
}) {
  const { formatMoney } = usePreferences();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const onSelectRouteIdRef = useRef(onSelectRouteId);
  const onSelectOptionRef = useRef(onSelectOption);
  const formatMoneyRef = useRef(formatMoney);
  onSelectRouteIdRef.current = onSelectRouteId;
  onSelectOptionRef.current = onSelectOption;
  formatMoneyRef.current = formatMoney;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: 9,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    overlayLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const invalidateNow = () => {
      if (mapRef.current === map) {
        map.invalidateSize({ animate: false });
      }
    };

    const resizeTimer = setTimeout(invalidateNow, 120);

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        invalidateNow();
      });
      observer.observe(el);
    }

    return () => {
      clearTimeout(resizeTimer);
      if (observer) {
        observer.disconnect();
      }
      map.remove();
      mapRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = overlayLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const activeRoute = resolveActiveRoute(routes, activeRouteId);
    const resolvedActiveId = activeRoute?.id || "";
    const routePoints = [];
    const boundsPoints = [];

    const ordered = [...(routes || [])].sort((a, b) => {
      const aActive = !a.blocked && a.id === resolvedActiveId ? 1 : 0;
      const bActive = !b.blocked && b.id === resolvedActiveId ? 1 : 0;
      return aActive - bActive;
    });

    let activePolyPts = null;

    ordered.forEach((route) => {
      const pts = (route.coordinates || [])
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && isCoord(pt[0], pt[1]))
        .map((pt) => [Number(pt[0]), Number(pt[1])]);

      if (pts.length < 2) return;

      const isBlocked = Boolean(route.blocked);
      const isActive = !isBlocked && route.id === resolvedActiveId;

      if (isActive) {
        activePolyPts = pts;
        pts.forEach((pt) => routePoints.push(pt));
      } else if (routePoints.length === 0) {
        pts.forEach((pt) => routePoints.push(pt));
      }

      const style = isBlocked
        ? { color: "#C0392B", weight: 3.5, opacity: 0.78, dashArray: "6 6" }
        : isActive
        ? { color: "#2E6F40", weight: 5, opacity: 0.96 }
        : { color: "#2A4356", weight: 3.5, opacity: 0.72, dashArray: "8 7" };

      const poly = L.polyline(pts, {
        ...style,
        className: !isBlocked && onSelectRouteIdRef.current ? "cursor-pointer" : "",
      }).addTo(layer);

      const statusLabel = isBlocked
        ? "Blocked (Landslide)"
        : isActive
        ? "Active"
        : "Click to switch";

      poly.bindTooltip(
        `<strong>${escapeHtml(route.name)}</strong> | ${route.distance_km} km · ~${route.duration_min} min · ${statusLabel}`,
        { sticky: true }
      );

      if (!isBlocked) {
        poly.on("click", () => onSelectRouteIdRef.current?.(route.id));
      }

      if (isActive) {
        poly.bringToFront();
      }
    });

    routePoints.forEach((pt) => boundsPoints.push(pt));

    // Option markers when browsing destinations or before route selection
    const hasRoutes = Array.isArray(routes) && routes.length > 0;
    const validOpts = (options || []).filter((opt) => isCoord(opt.lat, opt.lng));
    validOpts.forEach((opt) => {
      const isSelected =
        selectedOption &&
        selectedOption.destination_name?.toLowerCase() === opt.destination_name?.toLowerCase();
      if (hasRoutes && isSelected) return;

      const optPt = [Number(opt.lat), Number(opt.lng)];
      const marker = L.circleMarker(optPt, {
        radius: isSelected ? 9 : 6.5,
        color: "#FFFFFF",
        weight: 2,
        fillColor: isSelected ? "#D48822" : "#2A4356",
        fillOpacity: isSelected ? 0.95 : 0.72,
      }).addTo(layer);

      const estText = opt.per_person_inr
        ? `${formatMoneyRef.current(Number(opt.per_person_inr))} / person`
        : opt.region || "Regional destination";

      marker.bindPopup(
        `<strong>${escapeHtml(opt.destination_name)}</strong><br/>${escapeHtml(estText)}`
      );
      if (onSelectOptionRef.current) {
        marker.on("click", () => onSelectOptionRef.current?.(opt));
      }
    });

    // Real route endpoints (derived from active route or resolved geo, fallback to liveLocation/selectedOption)
    let originPt = null;
    if (activePolyPts && activePolyPts.length >= 2) {
      originPt = activePolyPts[0];
    } else if (isCoord(routePlan?.origin_resolved?.lat, routePlan?.origin_resolved?.lng)) {
      originPt = [Number(routePlan.origin_resolved.lat), Number(routePlan.origin_resolved.lng)];
    } else if (isCoord(liveLocation?.lat, liveLocation?.lng)) {
      originPt = [Number(liveLocation.lat), Number(liveLocation.lng)];
    }

    let destPt = null;
    if (activePolyPts && activePolyPts.length >= 2) {
      destPt = activePolyPts[activePolyPts.length - 1];
    } else if (isCoord(routePlan?.destination_resolved?.lat, routePlan?.destination_resolved?.lng)) {
      destPt = [
        Number(routePlan.destination_resolved.lat),
        Number(routePlan.destination_resolved.lng),
      ];
    } else if (isCoord(selectedOption?.lat, selectedOption?.lng)) {
      destPt = [Number(selectedOption.lat), Number(selectedOption.lng)];
    }

    if (originPt && hasRoutes) {
      const origLabel =
        routePlan?.origin_resolved?.name ||
        routePlan?.origin ||
        liveLocation?.locality ||
        liveLocation?.city ||
        "Starting Hub";
      L.circleMarker(originPt, {
        radius: 7,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2A4356",
        fillOpacity: 1,
      })
        .bindPopup(`<strong>Start</strong><br/>${escapeHtml(origLabel)}`)
        .addTo(layer);
    }

    if (destPt) {
      const destLabel =
        selectedOption?.destination_name ||
        routePlan?.destination_resolved?.name ||
        routePlan?.destination ||
        activeRoute?.name ||
        "Destination";
      L.circleMarker(destPt, {
        radius: 8.5,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2E6F40",
        fillOpacity: 1,
      })
        .bindPopup(`<strong>Destination</strong><br/>${escapeHtml(destLabel)}`)
        .addTo(layer);
      if (routePoints.length === 0) {
        boundsPoints.push(destPt);
      }
    }

    // En-route stoppages
    (enroutePins || []).forEach((pin) => {
      if (!isCoord(pin.lat, pin.lng)) return;
      const pinPt = [Number(pin.lat), Number(pin.lng)];
      boundsPoints.push(pinPt);
      const popupHtml = [
        `<div style="min-width:160px">`,
        `<div style="font-weight:700;color:#2A4356;">${escapeHtml(pin.name)}</div>`,
        `<div style="font-size:11px;font-weight:600;color:#2E6F40;margin-top:2px;">${escapeHtml(
          pin.type || "En-Route Stoppage"
        )}</div>`,
        pin.note
          ? `<div style="font-size:11px;color:#2A4356;margin-top:4px;line-height:1.4;">${escapeHtml(
              pin.note
            )}</div>`
          : "",
        `</div>`,
      ].join("");

      L.circleMarker(pinPt, {
        radius: 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#D48822",
        fillOpacity: 0.96,
      })
        .bindPopup(popupHtml)
        .addTo(layer);
    });

    // Live Location Marker (halo + crisp blue dot)
    if (isCoord(liveLocation?.lat, liveLocation?.lng)) {
      const livePt = [Number(liveLocation.lat), Number(liveLocation.lng)];
      L.circleMarker(livePt, {
        radius: 14,
        color: "transparent",
        fillColor: "#2563EB",
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(layer);

      const modeText = liveLocation.isGps ? "Live GPS" : "Selected starting area";
      L.circleMarker(livePt, {
        radius: 6.5,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2563EB",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${escapeHtml(modeText)}</strong><br/>${escapeHtml(
            liveLocation.label || liveLocation.city || "Your area"
          )}`
        )
        .addTo(layer);

      if (routePoints.length === 0) {
        boundsPoints.push(livePt);
      }
    }

    // Meetup Pins
    if (meetupResult) {
      (meetupResult.origins || []).forEach((orig) => {
        if (!isCoord(orig.lat, orig.lng)) return;
        const pt = [Number(orig.lat), Number(orig.lng)];
        boundsPoints.push(pt);
        L.circleMarker(pt, {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: "#2A4356",
          fillOpacity: 0.92,
        })
          .bindPopup(
            `<strong>${escapeHtml(orig.name)}</strong><br/>From ${escapeHtml(orig.location)}`
          )
          .addTo(layer);
      });

      const rec = meetupResult.recommended;
      if (rec && isCoord(rec.lat, rec.lng)) {
        const recPt = [Number(rec.lat), Number(rec.lng)];
        boundsPoints.push(recPt);
        const recMarker = L.circleMarker(recPt, {
          radius: 10.5,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#D48822",
          fillOpacity: 1,
        })
          .bindPopup(
            `<strong>Fair Midpoint: ${escapeHtml(rec.name)}</strong><br/>Avg ${rec.avg_eta_min} min`
          )
          .addTo(layer);
        if (!focusedStay && !activeSos) {
          recMarker.openPopup();
        }
      }
    }

    // Active SOS Pin
    let sosPt = null;
    let sosMarker = null;
    if (activeSos && isCoord(activeSos.lat, activeSos.lng)) {
      sosPt = [Number(activeSos.lat), Number(activeSos.lng)];
      boundsPoints.push(sosPt);
      const pulsingIcon = L.divIcon({
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
        html: `<span class="relative flex h-7 w-7 items-center justify-center"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C0392B] opacity-75"></span><span class="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-[#C0392B] shadow-sm"></span></span>`,
      });

      sosMarker = L.marker(sosPt, { icon: pulsingIcon })
        .bindPopup(
          `<strong>LIVE SOS: ${escapeHtml(activeSos.member_name || "Crew Member")}</strong><br/>${escapeHtml(
            activeSos.lat
          )}, ${escapeHtml(activeSos.lng)}`
        )
        .addTo(layer);
    }

    // Focused Stay Pin
    let stayPt = null;
    if (focusedStay && isCoord(focusedStay.lat, focusedStay.lng)) {
      const sLat = Number(focusedStay.lat);
      const sLng = Number(focusedStay.lng);
      stayPt = [sLat, sLng];
      const stayPrice = Number(focusedStay.stay_inr || focusedStay.per_night_inr || 0);
      const localityText = focusedStay.locality || focusedStay.note || "";
      const stayPopup = [
        `<div style="min-width:170px">`,
        `<div style="font-weight:700;color:#2A4356;">${escapeHtml(focusedStay.name)}</div>`,
        localityText
          ? `<div style="font-size:11px;color:#2A4356;margin-top:3px;">${escapeHtml(
              localityText
            )}</div>`
          : "",
        stayPrice > 0
          ? `<div style="font-size:11px;font-weight:700;color:#2E6F40;margin-top:4px;">${escapeHtml(
              formatMoneyRef.current(stayPrice)
            )} / night</div>`
          : "",
        `<div style="margin-top:6px;"><a href="https://maps.google.com/?q=${sLat},${sLng}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:600;color:#2E6F40;text-decoration:underline;">Open in Google Maps</a></div>`,
        `</div>`,
      ].join("");

      const stayMarker = L.circleMarker(stayPt, {
        radius: 9,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#2E6F40",
        fillOpacity: 1,
      })
        .bindPopup(stayPopup)
        .addTo(layer);

      map.invalidateSize({ animate: false });
      map.flyTo(stayPt, 15, { duration: 0.7 });
      stayMarker.openPopup();
      return;
    }

    if (sosPt && sosMarker) {
      map.invalidateSize({ animate: false });
      map.flyTo(sosPt, 13, { duration: 0.7 });
      sosMarker.openPopup();
      return;
    }

    // Smart Bounds Fitting when !focusedStay
    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();
      map.invalidateSize({ animate: false });
      if (
        bounds.isValid() &&
        (Math.abs(ne.lat - sw.lat) > 1e-6 || Math.abs(ne.lng - sw.lng) > 1e-6)
      ) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      } else {
        map.setView(boundsPoints[0], 13);
      }
    } else if (boundsPoints.length === 1) {
      map.invalidateSize({ animate: false });
      map.setView(boundsPoints[0], 13);
    }
  }, [
    options,
    selectedOption,
    routePlan,
    routes,
    activeRouteId,
    enroutePins,
    liveLocation,
    focusedStay,
    meetupResult,
    activeSos,
  ]);

  const activeRoute = resolveActiveRoute(routes, activeRouteId);
  const alternateCount = Math.max(0, (routes || []).filter((r) => !r.blocked).length - 1);

  return (
    <div className="relative h-full min-h-[360px] w-full overflow-hidden rounded-xl border border-[#2A4356]/15 bg-[#EAF0EC] shadow-sm">
      <div ref={containerRef} className="h-full min-h-[360px] w-full rounded-xl z-0" />

      {activeRoute && (
        <div className="pointer-events-none absolute left-3 top-3 z-[400] max-w-[82%] rounded-xl border border-[#2A4356]/15 bg-white/95 px-3 py-2 text-xs text-[#2A4356] shadow-sm backdrop-blur-sm">
          <div className="font-bold text-[#2A4356]">{activeRoute.name}</div>
          <div className="text-[11px] text-[#2A4356]/70">
            {activeRoute.distance_km} km · ~{activeRoute.duration_min} min · {alternateCount}{" "}
            {alternateCount === 1 ? "alternate" : "alternates"} · {(enroutePins || []).length}{" "}
            {(enroutePins || []).length === 1 ? "stoppage" : "stoppages"}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#2A4356]/15 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#2A4356] shadow-sm backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-white bg-[#2563EB] shadow-xs" />
          You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full bg-[#2E6F40]" />
          Active Route
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-[#2A4356]" />
          Alternate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D48822]" />
          Stoppages
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#C0392B]" />
          Blocked / SOS
        </span>
      </div>
    </div>
  );
}
