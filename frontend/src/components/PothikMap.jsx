import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Map as MapIcon, Layers, Mountain } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

const PothikMap3D = React.lazy(() => import("./PothikMap3D"));

const DEFAULT_CENTER = [26.92, 88.38];

const TILE_LAYERS = {
  "2d-street": {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
  },
  "2d-topo": {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenTopoMap (CC-BY-SA)",
    maxZoom: 17,
  },
};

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
  heightClass = "",
  className = "",
}) {
  const { formatMoney, highContrast, reduceMotion } = usePreferences();
  const [mapMode, setMapMode] = useState("2d-street"); // "2d-street" | "2d-topo" | "3d"
  const [leafletReady, setLeafletReady] = useState(false);

  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const tileLayerModeRef = useRef("");
  const overlayLayerRef = useRef(null);

  const onSelectRouteIdRef = useRef(onSelectRouteId);
  const onSelectOptionRef = useRef(onSelectOption);
  const formatMoneyRef = useRef(formatMoney);
  const mapModeRef = useRef(mapMode);
  const reduceMotionRef = useRef(reduceMotion);

  onSelectRouteIdRef.current = onSelectRouteId;
  onSelectOptionRef.current = onSelectOption;
  formatMoneyRef.current = formatMoney;
  mapModeRef.current = mapMode;
  reduceMotionRef.current = reduceMotion;

  const is3d = mapMode === "3d";

  const resolvedRoutes = useMemo(
    () => (Array.isArray(routes) && routes.length > 0 ? routes : routePlan?.routes || []),
    [routes, routePlan]
  );

  // Gracefully return to crisp 2D street tiles if High Contrast mode turns on
  useEffect(() => {
    if (highContrast && mapMode === "3d") {
      setMapMode("2d-street");
    }
  }, [highContrast, mapMode]);

  // Mount & cleanly tear down Leaflet when toggling between 2D modes and 3D Mountain
  useEffect(() => {
    if (is3d) return undefined;
    const el = containerRef.current;
    if (!el || mapRef.current) return undefined;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: 9,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    const initialMode = mapModeRef.current === "2d-topo" ? "2d-topo" : "2d-street";
    const tileCfg = TILE_LAYERS[initialMode];
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
    }).addTo(map);
    tileLayerModeRef.current = initialMode;

    overlayLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setLeafletReady(true);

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
      setLeafletReady(false);
      tileLayerRef.current = null;
      tileLayerModeRef.current = "";
      overlayLayerRef.current = null;
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // ignore teardown errors
      }
    };
  }, [is3d]);

  // Swap Leaflet tile layer smoothly between 2D Map and 2D Topo without losing bounds
  useEffect(() => {
    const map = mapRef.current;
    if (is3d || !leafletReady || !map) return;

    const targetMode = mapMode === "2d-topo" ? "2d-topo" : "2d-street";
    if (tileLayerModeRef.current === targetMode && tileLayerRef.current) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const tileCfg = TILE_LAYERS[targetMode];
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
    }).addTo(map);
    tileLayerModeRef.current = targetMode;
  }, [mapMode, is3d, leafletReady]);

  // Draw 2D Leaflet polylines, markers, and smart bounds
  useEffect(() => {
    const map = mapRef.current;
    const layer = overlayLayerRef.current;
    if (is3d || !leafletReady || !map || !layer) return;

    layer.clearLayers();

    const activeRoute = resolveActiveRoute(resolvedRoutes, activeRouteId);
    const resolvedActiveId = activeRoute?.id || "";
    const routePoints = [];
    const boundsPoints = [];

    const ordered = [...resolvedRoutes].sort((a, b) => {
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
        ? { color: "#B83227", weight: 3.5, opacity: 0.78, dashArray: "6 6" }
        : isActive
        ? { color: "#1B5E3F", weight: 5, opacity: 0.96 }
        : { color: "#132625", weight: 3.5, opacity: 0.72, dashArray: "8 7" };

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
    const hasRoutes = resolvedRoutes.length > 0;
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
        fillColor: isSelected ? "#C97A1B" : "#132625",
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
        color: "#FBF9F4",
        weight: 2.5,
        fillColor: "#132625",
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
        color: "#FBF9F4",
        weight: 2.5,
        fillColor: "#1B5E3F",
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
        `<div style="font-weight:700;color:#132625;">${escapeHtml(pin.name)}</div>`,
        `<div style="font-size:11px;font-weight:600;color:#1B5E3F;margin-top:2px;">${escapeHtml(
          pin.type || "En-Route Stoppage"
        )}</div>`,
        pin.note
          ? `<div style="font-size:11px;color:#132625;margin-top:4px;line-height:1.4;">${escapeHtml(
              pin.note
            )}</div>`
          : "",
        `</div>`,
      ].join("");

      L.circleMarker(pinPt, {
        radius: 7,
        color: "#FBF9F4",
        weight: 2,
        fillColor: "#C97A1B",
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
          color: "#FBF9F4",
          weight: 2,
          fillColor: "#132625",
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
          color: "#FBF9F4",
          weight: 2.5,
          fillColor: "#C97A1B",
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
        html: `<span class="relative flex h-7 w-7 items-center justify-center"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B83227] opacity-75"></span><span class="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-[#B83227] shadow-sm"></span></span>`,
      });

      sosMarker = L.marker(sosPt, { icon: pulsingIcon })
        .bindPopup(
          `<strong>LIVE SOS: ${escapeHtml(activeSos.member_name || "Crew Member")}</strong><br/>${escapeHtml(
            activeSos.lat
          )}, ${escapeHtml(activeSos.lng)}`
        )
        .addTo(layer);
    }

    const flyOpts = reduceMotionRef.current ? { animate: false } : { duration: 0.7 };

    // Focused Stay Pin
    if (focusedStay && isCoord(focusedStay.lat, focusedStay.lng)) {
      const sLat = Number(focusedStay.lat);
      const sLng = Number(focusedStay.lng);
      const stayPt = [sLat, sLng];
      const stayPrice = Number(focusedStay.stay_inr || focusedStay.per_night_inr || 0);
      const localityText = focusedStay.locality || focusedStay.note || "";
      const stayPopup = [
        `<div style="min-width:170px">`,
        `<div style="font-weight:700;color:#132625;">${escapeHtml(focusedStay.name)}</div>`,
        localityText
          ? `<div style="font-size:11px;color:#132625;margin-top:3px;">${escapeHtml(
              localityText
            )}</div>`
          : "",
        stayPrice > 0
          ? `<div style="font-size:11px;font-weight:700;color:#1B5E3F;margin-top:4px;">${escapeHtml(
              formatMoneyRef.current(stayPrice)
            )} / night</div>`
          : "",
        `<div style="margin-top:6px;"><a href="https://maps.google.com/?q=${sLat},${sLng}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:600;color:#1B5E3F;text-decoration:underline;">Open in Google Maps</a></div>`,
        `</div>`,
      ].join("");

      const stayMarker = L.circleMarker(stayPt, {
        radius: 9,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#1B5E3F",
        fillOpacity: 1,
      })
        .bindPopup(stayPopup)
        .addTo(layer);

      map.invalidateSize({ animate: false });
      map.flyTo(stayPt, 15, flyOpts);
      stayMarker.openPopup();
      return;
    }

    if (sosPt && sosMarker) {
      map.invalidateSize({ animate: false });
      map.flyTo(sosPt, 13, flyOpts);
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
        map.fitBounds(bounds, { padding: [38, 38], maxZoom: 13 });
      } else {
        map.setView(boundsPoints[0], 13);
      }
    } else if (boundsPoints.length === 1) {
      map.invalidateSize({ animate: false });
      map.setView(boundsPoints[0], 13);
    }
  }, [
    is3d,
    leafletReady,
    options,
    selectedOption,
    routePlan,
    resolvedRoutes,
    activeRouteId,
    enroutePins,
    liveLocation,
    focusedStay,
    meetupResult,
    activeSos,
  ]);

  const activeRoute = resolveActiveRoute(resolvedRoutes, activeRouteId);
  const alternateCount = Math.max(0, resolvedRoutes.filter((r) => !r.blocked).length - 1);

  return (
    <div
      className={`relative isolate z-0 flex w-full flex-col overflow-hidden rounded-xl border border-[#132625]/15 bg-[#F1ECE1] shadow-sm ${
        heightClass || "h-full min-h-[300px] sm:min-h-[360px]"
      } ${className}`.trim()}
    >
      <div className="relative flex-1 min-h-0 w-full">
        {!is3d ? (
          <div ref={containerRef} className="relative z-0 h-full w-full" />
        ) : (
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#132625] text-xs font-semibold text-[#FBF9F4]">
                Loading 3D Himalayan terrain...
              </div>
            }
          >
            <PothikMap3D
              routes={resolvedRoutes}
              routePlan={routePlan}
              activeRouteId={activeRouteId}
              selectedOption={selectedOption}
              enroutePins={enroutePins}
              meetupResult={meetupResult}
              activeSos={activeSos}
              liveLocation={liveLocation}
              focusedStay={focusedStay}
              onSelectRouteId={onSelectRouteId}
              onFallback2D={() => setMapMode("2d-street")}
              reduceMotion={reduceMotion}
            />
          </Suspense>
        )}

        {/* Top Overlay: Active Route Summary (left) + 2D / 2D Topo / 3D Mountain Switcher (right) */}
        <div className="pointer-events-none absolute inset-x-2.5 sm:inset-x-3 top-2.5 sm:top-3 z-[450] flex flex-col-reverse sm:flex-row sm:items-start sm:justify-between gap-2">
          {activeRoute ? (
            <div className="max-w-full sm:max-w-[52%] rounded-xl border border-[#132625]/15 bg-[#FBF9F4]/95 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs text-[#132625] shadow-md backdrop-blur-md">
              <div className="truncate font-bold text-[#132625]">{activeRoute.name}</div>
              <div className="font-mono-num text-[10px] sm:text-[11px] text-[#3B5250]">
                {activeRoute.distance_km} km · ~{activeRoute.duration_min} min · {alternateCount}{" "}
                {alternateCount === 1 ? "alternate" : "alternates"} · {(enroutePins || []).length}{" "}
                {(enroutePins || []).length === 1 ? "stoppage" : "stoppages"}
              </div>
            </div>
          ) : (
            <span />
          )}

          <div
            role="group"
            aria-label="Map view mode"
            className="pointer-events-auto ml-auto inline-flex items-center rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 p-0.5 shadow-md backdrop-blur-md"
          >
            <button
              type="button"
              aria-pressed={mapMode === "2d-street"}
              onClick={() => setMapMode("2d-street")}
              className={`inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                mapMode === "2d-street"
                  ? "bg-[#132625] text-[#FBF9F4]"
                  : "text-[#3B5250] hover:text-[#132625]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 sm:h-3 sm:w-3 text-[#C97A1B]" />
              <span>
                2D<span className="hidden sm:inline"> Map</span>
              </span>
            </button>

            <button
              type="button"
              aria-pressed={mapMode === "2d-topo"}
              onClick={() => setMapMode("2d-topo")}
              className={`inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                mapMode === "2d-topo"
                  ? "bg-[#132625] text-[#FBF9F4]"
                  : "text-[#3B5250] hover:text-[#132625]"
              }`}
            >
              <Layers className="h-3.5 w-3.5 sm:h-3 sm:w-3 text-[#C97A1B]" />
              <span>
                <span className="hidden sm:inline">2D </span>Topo
              </span>
            </button>

            <button
              type="button"
              aria-pressed={mapMode === "3d"}
              disabled={highContrast}
              title={
                highContrast
                  ? "3D terrain disabled in High Contrast mode"
                  : "Interactive 3D Himalayan terrain"
              }
              onClick={() => {
                if (!highContrast) setMapMode("3d");
              }}
              className={`inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                highContrast
                  ? "cursor-not-allowed opacity-45 text-[#3B5250]/60"
                  : mapMode === "3d"
                  ? "bg-[#1B5E3F] text-[#FBF9F4] cursor-pointer"
                  : "text-[#3B5250] hover:text-[#132625] cursor-pointer"
              }`}
            >
              <Mountain className="h-3.5 w-3.5 sm:h-3 sm:w-3 text-[#C97A1B]" />
              <span>
                3D<span className="hidden sm:inline"> Mountain</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Crisp Bottom Map Legend visible under both 2D and 3D modes */}
      <div className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#132625]/12 bg-[#FBF9F4] px-3 py-2 text-[11px] font-medium text-[#132625]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-white bg-[#132625] shadow-xs" />
          You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full bg-[#1B5E3F]" />
          Active Route
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-[#132625]" />
          Alternate (tap to switch)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#C97A1B]" />
          Stoppages
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#B83227]" />
          Blocked / SOS
        </span>
      </div>
    </div>
  );
}
