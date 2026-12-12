import React, { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
if (typeof maplibregl.setWorkerUrl === "function") {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}
import "maplibre-gl/dist/maplibre-gl.css";
import { RotateCw, Mountain, Satellite, Map as MapIcon, Compass, AlertTriangle } from "lucide-react";

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
}

function toLngLat(lat, lng) {
  return [Number(lng), Number(lat)];
}

function buildMapStyle() {
  return {
    version: 8,
    sources: {
      osmRaster: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        attribution: "&copy; OpenStreetMap contributors",
      },
      satRaster: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "Imagery &copy; Esri",
      },
      terrainDem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 15,
      },
      hillshadeDem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 15,
      },
    },
    layers: [
      {
        id: "base-osm",
        type: "raster",
        source: "osmRaster",
        layout: { visibility: "visible" },
      },
      {
        id: "base-sat",
        type: "raster",
        source: "satRaster",
        layout: { visibility: "none" },
      },
      {
        id: "himalayan-hillshade",
        type: "hillshade",
        source: "hillshadeDem",
        paint: {
          "hillshade-exaggeration": 0.42,
          "hillshade-shadow-color": "#162A2C",
          "hillshade-highlight-color": "#FAF8F3",
          "hillshade-accent-color": "#1F5E3B",
        },
      },
    ],
    terrain: {
      source: "terrainDem",
      exaggeration: 1.45,
    },
  };
}

function createPopupNode(title, subtitle = "", linkHref = "", linkLabel = "") {
  const wrap = document.createElement("div");
  wrap.style.fontFamily = "'Manrope', system-ui, sans-serif";
  wrap.style.color = "#162A2C";
  wrap.style.minWidth = "150px";
  wrap.style.maxWidth = "230px";

  const heading = document.createElement("div");
  heading.textContent = String(title || "");
  heading.style.fontWeight = "700";
  heading.style.fontSize = "12px";
  heading.style.lineHeight = "1.3";
  wrap.appendChild(heading);

  if (subtitle) {
    const sub = document.createElement("div");
    sub.textContent = String(subtitle);
    sub.style.fontSize = "11px";
    sub.style.marginTop = "3px";
    sub.style.color = "rgba(22, 42, 44, 0.72)";
    wrap.appendChild(sub);
  }

  if (linkHref) {
    const a = document.createElement("a");
    a.href = linkHref;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = linkLabel || "Open in Google Maps";
    a.style.display = "inline-block";
    a.style.marginTop = "6px";
    a.style.fontSize = "11px";
    a.style.fontWeight = "700";
    a.style.color = "#1F5E3B";
    a.style.textDecoration = "underline";
    wrap.appendChild(a);
  }

  return wrap;
}

function createDotElement(bgColor, sizePx = 14, borderColor = "#FAF8F3", haloColor = "") {
  const outer = document.createElement("div");
  outer.style.width = `${sizePx}px`;
  outer.style.height = `${sizePx}px`;
  outer.style.borderRadius = "9999px";
  outer.style.backgroundColor = bgColor;
  outer.style.border = `2.5px solid ${borderColor}`;
  outer.style.boxShadow = haloColor
    ? `0 0 0 6px ${haloColor}, 0 2px 6px rgba(22,42,44,0.32)`
    : "0 2px 6px rgba(22,42,44,0.32)";
  outer.style.cursor = "pointer";
  return outer;
}

export default function PothikMap3D({
  routes = [],
  routePlan = null,
  activeRouteId = "",
  selectedOption = null,
  enroutePins = [],
  meetupResult = null,
  activeSos = null,
  liveLocation = null,
  focusedStay = null,
  onSelectRouteId,
  onFallback2D,
  reduceMotion = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const onSelectRef = useRef(onSelectRouteId);
  const reduceMotionRef = useRef(reduceMotion);
  const [mapReady, setMapReady] = useState(false);
  const [surface, setSurface] = useState("terrain"); // "terrain" | "satellite"
  const [steepPitch, setSteepPitch] = useState(true);
  const steepPitchRef = useRef(steepPitch);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectRouteId;
  }, [onSelectRouteId]);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);

  steepPitchRef.current = steepPitch;

  const routeList = useMemo(
    () => (Array.isArray(routes) && routes.length ? routes : routePlan?.routes || []),
    [routes, routePlan]
  );

  const activeRoute = useMemo(() => {
    const open = routeList.filter((r) => !r.blocked);
    return (
      open.find((r) => r.id === activeRouteId) ||
      open.find((r) => r.is_recommended) ||
      open[0] ||
      null
    );
  }, [routeList, activeRouteId]);

  // Mount MapLibre GL 3D instance once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || webglError) return undefined;

    container.replaceChildren();
    let map;
    try {
      map = new maplibregl.Map({
        container,
        style: buildMapStyle(),
        center: [88.3953, 26.85],
        zoom: 9.8,
        pitch: 58,
        bearing: -16,
        maxPitch: 75,
        antialias: true,
        attributionControl: true,
      });
    } catch {
      setWebglError(true);
      return undefined;
    }

    mapRef.current = map;

    const canvas = map.getCanvas();
    function handleContextLost(e) {
      e.preventDefault();
      setWebglError(true);
    }
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");

    map.on("load", () => {
      map.addSource("pothik-routes", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "routes-alternate",
        type: "line",
        source: "pothik-routes",
        filter: ["==", ["get", "status"], "alternate"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#162A2C",
          "line-width": 3.5,
          "line-opacity": 0.72,
          "line-dasharray": [2.2, 1.8],
        },
      });

      map.addLayer({
        id: "routes-blocked",
        type: "line",
        source: "pothik-routes",
        filter: ["==", ["get", "status"], "blocked"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#B83227",
          "line-width": 3.5,
          "line-opacity": 0.8,
          "line-dasharray": [1.5, 1.5],
        },
      });

      map.addLayer({
        id: "routes-active-casing",
        type: "line",
        source: "pothik-routes",
        filter: ["==", ["get", "status"], "active"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#FAF8F3",
          "line-width": 7.5,
          "line-opacity": 0.85,
        },
      });

      map.addLayer({
        id: "routes-active",
        type: "line",
        source: "pothik-routes",
        filter: ["==", ["get", "status"], "active"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1F5E3B",
          "line-width": 4.5,
        },
      });

      map.on("mouseenter", "routes-alternate", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "routes-alternate", () => {
        map.getCanvas().style.cursor = "";
      });
      map.on("click", "routes-alternate", (e) => {
        const feat = e.features && e.features[0];
        const rId = feat?.properties?.routeId;
        if (rId) {
          onSelectRef.current?.(rId);
        }
      });

      setMapReady(true);
    });

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        try {
          map.resize();
        } catch {
          // ignore during teardown
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      setMapReady(false);
      if (resizeObserver) resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [webglError]);

  // Toggle 3D Terrain (OSM + Hillshade) vs Satellite (Esri Imagery + Hillshade)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      map.setLayoutProperty("base-osm", "visibility", surface === "terrain" ? "visible" : "none");
      map.setLayoutProperty("base-sat", "visibility", surface === "satellite" ? "visible" : "none");
    } catch {
      // style layers not ready
    }
  }, [surface, mapReady]);

  // Update GeoJSON routes, markers, and camera framing
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // 1. Update route lines GeoJSON (flip Leaflet [lat, lng] -> GeoJSON [lng, lat])
    const features = [];
    const boundsPoints = [];

    routeList.forEach((r) => {
      const rawCoords = Array.isArray(r.coordinates) ? r.coordinates : [];
      const geoCoords = rawCoords
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && isCoord(pt[0], pt[1]))
        .map((pt) => toLngLat(pt[0], pt[1]));
      if (geoCoords.length < 2) return;

      const isActive = activeRoute && r.id === activeRoute.id && !r.blocked;
      const status = r.blocked ? "blocked" : isActive ? "active" : "alternate";

      if (isActive) {
        geoCoords.forEach((pt) => boundsPoints.push(pt));
      }

      features.push({
        type: "Feature",
        properties: {
          routeId: r.id || "",
          name: r.name || "Hill Corridor",
          status,
        },
        geometry: {
          type: "LineString",
          coordinates: geoCoords,
        },
      });
    });

    const src = map.getSource("pothik-routes");
    if (src) {
      src.setData({ type: "FeatureCollection", features });
    }

    // 2. Clear previous HTML markers cleanly
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    function addMarker(lngLat, el, popupNode = null) {
      const marker = new maplibregl.Marker({ element: el }).setLngLat(lngLat);
      if (popupNode) {
        marker.setPopup(new maplibregl.Popup({ offset: 14, closeButton: true }).setDOMContent(popupNode));
      }
      marker.addTo(map);
      markersRef.current.push(marker);
      return marker;
    }

    // Origin & Destination markers from real active route endpoints or resolved metadata
    const activeCoords = Array.isArray(activeRoute?.coordinates) ? activeRoute.coordinates : [];
    const origPt =
      activeCoords.length >= 2 && isCoord(activeCoords[0][0], activeCoords[0][1])
        ? {
            lat: activeCoords[0][0],
            lng: activeCoords[0][1],
            name: routePlan?.origin_resolved?.name || routePlan?.origin || "Origin",
          }
        : isCoord(routePlan?.origin_resolved?.lat, routePlan?.origin_resolved?.lng)
        ? routePlan.origin_resolved
        : null;

    const destPt =
      activeCoords.length >= 2 &&
      isCoord(activeCoords[activeCoords.length - 1][0], activeCoords[activeCoords.length - 1][1])
        ? {
            lat: activeCoords[activeCoords.length - 1][0],
            lng: activeCoords[activeCoords.length - 1][1],
            name:
              selectedOption?.destination_name ||
              routePlan?.destination_resolved?.name ||
              routePlan?.destination ||
              "Destination",
          }
        : isCoord(routePlan?.destination_resolved?.lat, routePlan?.destination_resolved?.lng)
        ? routePlan.destination_resolved
        : isCoord(selectedOption?.lat, selectedOption?.lng)
        ? {
            lat: selectedOption.lat,
            lng: selectedOption.lng,
            name: selectedOption.destination_name || "Destination",
          }
        : null;

    if (origPt) {
      const ll = toLngLat(origPt.lat, origPt.lng);
      boundsPoints.push(ll);
      addMarker(
        ll,
        createDotElement("#162A2C", 15, "#FAF8F3"),
        createPopupNode(`Start: ${origPt.name}`, "Corridor departure point")
      );
    }

    if (destPt) {
      const ll = toLngLat(destPt.lat, destPt.lng);
      boundsPoints.push(ll);
      addMarker(
        ll,
        createDotElement("#1F5E3B", 17, "#FAF8F3", "rgba(31,94,59,0.22)"),
        createPopupNode(
          `Destination: ${destPt.name}`,
          activeRoute ? `${activeRoute.distance_km} km | ~${activeRoute.duration_min} min` : ""
        )
      );
    }

    // Live user location marker
    if (isCoord(liveLocation?.lat, liveLocation?.lng)) {
      const ll = toLngLat(liveLocation.lat, liveLocation.lng);
      if (boundsPoints.length === 0) boundsPoints.push(ll);
      addMarker(
        ll,
        createDotElement("#2563EB", 13, "#FFFFFF", "rgba(37,99,235,0.24)"),
        createPopupNode(
          liveLocation.label || "Your Location",
          liveLocation.isGps ? "Live GPS position" : "Selected starting area"
        )
      );
    }

    // En-route stoppages
    (enroutePins || []).forEach((pin) => {
      if (!isCoord(pin?.lat, pin?.lng)) return;
      const ll = toLngLat(pin.lat, pin.lng);
      boundsPoints.push(ll);
      addMarker(
        ll,
        createDotElement("#C87D1E", 12, "#FAF8F3"),
        createPopupNode(pin.name || "Stoppage", pin.note || pin.type || "En-route halt")
      );
    });

    // Fair Meet-Up origins & recommended rally hub
    if (meetupResult) {
      (meetupResult.origins || []).forEach((o) => {
        if (!isCoord(o?.lat, o?.lng)) return;
        const ll = toLngLat(o.lat, o.lng);
        boundsPoints.push(ll);
        addMarker(
          ll,
          createDotElement("#162A2C", 12, "#C87D1E"),
          createPopupNode(o.name || "Friend", o.location || "Starting location")
        );
      });
      const rec = meetupResult.recommended;
      if (rec && isCoord(rec.lat, rec.lng)) {
        const ll = toLngLat(rec.lat, rec.lng);
        boundsPoints.push(ll);
        addMarker(
          ll,
          createDotElement("#C87D1E", 17, "#FAF8F3", "rgba(200,125,30,0.28)"),
          createPopupNode(
            `Fair Meet-Up: ${rec.name}`,
            `Avg ${rec.avg_eta_min} min | Spread ${rec.eta_spread_min} min`
          )
        );
      }
    }

    // Active SOS marker
    let sosLngLat = null;
    let sosMarker = null;
    if (activeSos && isCoord(activeSos.lat, activeSos.lng)) {
      sosLngLat = toLngLat(activeSos.lat, activeSos.lng);
      boundsPoints.push(sosLngLat);
      sosMarker = addMarker(
        sosLngLat,
        createDotElement("#B83227", 18, "#FFFFFF", "rgba(184,50,39,0.34)"),
        createPopupNode(
          `SOS Active: ${activeSos.member_name || activeSos.sender || "Crew Member"}`,
          activeSos.note || `${activeSos.lat}, ${activeSos.lng}`
        )
      );
    }

    const animScale = reduceMotionRef.current ? 0 : 1;

    // Focused Stay pin (flies smoothly directly to the stay in 3D!)
    if (focusedStay && isCoord(focusedStay.lat, focusedStay.lng)) {
      const sLat = Number(focusedStay.lat);
      const sLng = Number(focusedStay.lng);
      const ll = toLngLat(sLat, sLng);
      const stayMarker = addMarker(
        ll,
        createDotElement("#1F5E3B", 18, "#FFFFFF", "rgba(31,94,59,0.32)"),
        createPopupNode(
          focusedStay.name || "Selected Stay",
          focusedStay.locality || focusedStay.note || focusedStay.type || "Verified local stay",
          `https://maps.google.com/?q=${sLat},${sLng}`,
          "Open in Google Maps"
        )
      );
      stayMarker.togglePopup();
      map.flyTo({
        center: ll,
        zoom: 14.8,
        pitch: 60,
        bearing: -18,
        duration: 850 * animScale,
      });
      return;
    }

    if (sosLngLat && sosMarker) {
      sosMarker.togglePopup();
      map.flyTo({
        center: sosLngLat,
        zoom: 13.4,
        pitch: steepPitchRef.current ? 58 : 26,
        bearing: -16,
        duration: 750 * animScale,
      });
      return;
    }

    // Frame active route bounds smoothly
    const targetPitch = steepPitchRef.current ? 58 : 26;
    if (boundsPoints.length >= 2) {
      const bounds = new maplibregl.LngLatBounds(boundsPoints[0], boundsPoints[0]);
      boundsPoints.forEach((pt) => bounds.extend(pt));
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      if (Math.abs(sw.lng - ne.lng) > 0.0005 || Math.abs(sw.lat - ne.lat) > 0.0005) {
        map.fitBounds(bounds, {
          padding: { top: 56, bottom: 52, left: 48, right: 48 },
          maxZoom: 13.2,
          pitch: targetPitch,
          bearing: -16,
          duration: 750 * animScale,
        });
      } else {
        map.flyTo({ center: boundsPoints[0], zoom: 13.2, pitch: targetPitch, duration: 650 * animScale });
      }
    } else if (boundsPoints.length === 1) {
      map.flyTo({ center: boundsPoints[0], zoom: 13.2, pitch: targetPitch, duration: 650 * animScale });
    }
  }, [
    mapReady,
    routeList,
    activeRoute,
    routePlan,
    selectedOption,
    enroutePins,
    meetupResult,
    activeSos,
    liveLocation,
    focusedStay,
  ]);

  function handleRotate45() {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: map.getBearing() + 45,
      duration: reduceMotionRef.current ? 0 : 500,
    });
  }

  function handleTogglePitch() {
    const map = mapRef.current;
    const next = !steepPitch;
    setSteepPitch(next);
    if (map) {
      map.easeTo({
        pitch: next ? 60 : 24,
        duration: reduceMotionRef.current ? 0 : 500,
      });
    }
  }

  function handleResetCamera() {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: -16,
      pitch: 58,
      duration: reduceMotionRef.current ? 0 : 550,
    });
    setSteepPitch(true);
  }

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#162A2C] p-6 text-center text-[#FAF8F3]">
        <AlertTriangle className="h-6 w-6 text-[#C87D1E]" />
        <div>
          <p className="font-display text-base font-bold">3D Terrain requires WebGL</p>
          <p className="mt-1 text-xs text-[#FAF8F3]/75">
            Your browser or graphics context paused WebGL rendering. Switch back to the lightweight 2D map.
          </p>
        </div>
        <button
          type="button"
          onClick={onFallback2D}
          className="rounded-full bg-[#C87D1E] px-4 py-1.5 text-xs font-bold text-[#FAF8F3] transition hover:bg-[#b26c16] cursor-pointer"
        >
          Switch to 2D Map
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#162A2C]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Compact 3D Camera & Surface Controls (Bottom-Left) */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-3.5rem)] flex-wrap items-center gap-1.5">
        <div className="inline-flex items-center rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 p-0.5 shadow-md backdrop-blur-md">
          <button
            type="button"
            onClick={() => setSurface("terrain")}
            className={`inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              surface === "terrain"
                ? "bg-[#132625] text-[#FBF9F4]"
                : "text-[#3B5250] hover:text-[#132625]"
            }`}
          >
            <MapIcon className="h-3 w-3 text-[#C97A1B]" />
            <span>Terrain</span>
          </button>
          <button
            type="button"
            onClick={() => setSurface("satellite")}
            className={`inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
              surface === "satellite"
                ? "bg-[#1B5E3F] text-[#FBF9F4]"
                : "text-[#3B5250] hover:text-[#132625]"
            }`}
          >
            <Satellite className="h-3 w-3 text-[#C97A1B]" />
            <span>Satellite</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleTogglePitch}
          title="Toggle 3D tilt angle"
          aria-label="Toggle 3D tilt angle"
          className="inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 px-2.5 py-1 text-[11px] font-bold text-[#132625] shadow-md backdrop-blur-md transition hover:border-[#C97A1B] cursor-pointer"
        >
          <Mountain className="h-3 w-3 text-[#1B5E3F]" />
          <span>
            <span className="hidden sm:inline">{steepPitch ? "Tilt " : "Angle "}</span>
            {steepPitch ? "60°" : "24°"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleRotate45}
          title="Rotate 3D view 45 degrees"
          aria-label="Rotate 3D view 45 degrees"
          className="inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 px-2.5 py-1 text-[11px] font-bold text-[#132625] shadow-md backdrop-blur-md transition hover:border-[#C97A1B] cursor-pointer"
        >
          <RotateCw className="h-3 w-3 text-[#C97A1B]" />
          <span className="hidden sm:inline">Rotate</span>
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          title="Reset 3D camera orientation"
          aria-label="Reset 3D camera orientation"
          className="inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 px-2.5 py-1 text-[11px] font-bold text-[#132625] shadow-md backdrop-blur-md transition hover:border-[#C97A1B] cursor-pointer"
        >
          <Compass className="h-3 w-3 text-[#3B5250]" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </div>
  );
}
