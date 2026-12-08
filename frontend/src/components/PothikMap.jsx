import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [26.92, 88.38];

function isValidCoord(lat, lng) {
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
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
  routes = [],
  activeRouteId = "",
  onSelectRouteId,
  enroutePins = [],
  meetupResult = null,
  activeSos = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const overlayLayerRef = useRef(null);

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

    routeLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    overlayLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const invalidateNow = () => {
      if (mapRef.current === map) {
        map.invalidateSize({ animate: false });
      }
    };

    const resizeTimerShort = setTimeout(invalidateNow, 90);
    const resizeTimerSettled = setTimeout(invalidateNow, 260);

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        invalidateNow();
      });
      observer.observe(el);
    }

    return () => {
      clearTimeout(resizeTimerShort);
      clearTimeout(resizeTimerSettled);
      if (observer) {
        observer.disconnect();
      }
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPts = [];
    const activeRoute = resolveActiveRoute(routes, activeRouteId);
    const resolvedActiveId = activeRoute?.id || "";

    const ordered = [...(routes || [])].sort((a, b) => {
      const aActive = !a.blocked && a.id === resolvedActiveId ? 1 : 0;
      const bActive = !b.blocked && b.id === resolvedActiveId ? 1 : 0;
      return aActive - bActive;
    });

    let endpointPts = null;
    let endpointLabel = "";

    ordered.forEach((route) => {
      const pts = (route.coordinates || [])
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && isValidCoord(pt[0], pt[1]))
        .map((pt) => [Number(pt[0]), Number(pt[1])]);

      if (pts.length < 2) return;
      pts.forEach((pt) => boundsPts.push(pt));

      const isBlocked = Boolean(route.blocked);
      const isActive = !isBlocked && route.id === resolvedActiveId;

      const style = isBlocked
        ? { color: "#C0392B", weight: 3.5, opacity: 0.78, dashArray: "6 6" }
        : isActive
        ? { color: "#2E6F40", weight: 5, opacity: 0.96 }
        : { color: "#2A4356", weight: 3.5, opacity: 0.7, dashArray: "8 7" };

      const poly = L.polyline(pts, {
        ...style,
        className: !isBlocked && onSelectRouteId ? "cursor-pointer" : "",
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

      if (!isBlocked && onSelectRouteId) {
        poly.on("click", () => onSelectRouteId(route.id));
      }

      if (isActive) {
        poly.bringToFront();
        endpointPts = pts;
        endpointLabel = route.name;
      } else if (!endpointPts) {
        endpointPts = pts;
        endpointLabel = route.name;
      }
    });

    if (endpointPts && endpointPts.length >= 2) {
      const startPt = endpointPts[0];
      const endPt = endpointPts[endpointPts.length - 1];

      L.circleMarker(startPt, {
        radius: 7,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2A4356",
        fillOpacity: 1,
      })
        .bindPopup("<strong>Origin Hub</strong>")
        .addTo(layer);

      L.circleMarker(endPt, {
        radius: 8.5,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2E6F40",
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>Destination</strong><br/>${escapeHtml(
            selectedOption?.destination_name || endpointLabel
          )}`
        )
        .addTo(layer);
    }

    (enroutePins || []).forEach((pin) => {
      if (isValidCoord(pin.lat, pin.lng)) {
        boundsPts.push([Number(pin.lat), Number(pin.lng)]);
      }
    });

    if (boundsPts.length >= 2 && !activeSos && !meetupResult) {
      map.invalidateSize({ animate: false });
      map.fitBounds(L.latLngBounds(boundsPts), { padding: [36, 36], maxZoom: 12 });
    }
  }, [routes, activeRouteId, enroutePins, activeSos, meetupResult, selectedOption, onSelectRouteId]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const validOpts = (options || []).filter((opt) => isValidCoord(opt.lat, opt.lng));
    const hasRoutes = Array.isArray(routes) && routes.length > 0;

    validOpts.forEach((opt) => {
      const isSelected =
        selectedOption &&
        selectedOption.destination_name?.toLowerCase() === opt.destination_name?.toLowerCase();

      const marker = L.circleMarker([Number(opt.lat), Number(opt.lng)], {
        radius: isSelected ? 9 : 6.5,
        color: "#FFFFFF",
        weight: 2,
        fillColor: isSelected ? "#D48822" : "#2A4356",
        fillOpacity: isSelected ? 0.95 : 0.72,
      }).addTo(layer);

      const estText = opt.per_person_inr
        ? `INR ${Number(opt.per_person_inr).toLocaleString("en-IN")} / person`
        : opt.region || "Regional destination";

      marker.bindPopup(`<strong>${escapeHtml(opt.destination_name)}</strong><br/>${escapeHtml(estText)}`);
      if (onSelectOption) {
        marker.on("click", () => onSelectOption(opt));
      }
    });

    if (
      !hasRoutes &&
      selectedOption &&
      isValidCoord(selectedOption.lat, selectedOption.lng) &&
      !activeSos &&
      !meetupResult
    ) {
      map.flyTo([Number(selectedOption.lat), Number(selectedOption.lng)], 11, { duration: 0.6 });
    }
  }, [options, selectedOption, routes, activeSos, meetupResult, onSelectOption]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = overlayLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    (enroutePins || []).forEach((pin) => {
      if (!isValidCoord(pin.lat, pin.lng)) return;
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

      L.circleMarker([Number(pin.lat), Number(pin.lng)], {
        radius: 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#D48822",
        fillOpacity: 0.96,
      })
        .bindPopup(popupHtml)
        .addTo(layer);
    });

    if (meetupResult) {
      const meetupBounds = [];
      (meetupResult.origins || []).forEach((orig) => {
        if (!isValidCoord(orig.lat, orig.lng)) return;
        const pt = [Number(orig.lat), Number(orig.lng)];
        meetupBounds.push(pt);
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
      if (rec && isValidCoord(rec.lat, rec.lng)) {
        const recPt = [Number(rec.lat), Number(rec.lng)];
        meetupBounds.push(recPt);
        L.circleMarker(recPt, {
          radius: 10.5,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#D48822",
          fillOpacity: 1,
        })
          .bindPopup(
            `<strong>Fair Midpoint: ${escapeHtml(rec.name)}</strong><br/>Avg ${rec.avg_eta_min} min`
          )
          .addTo(layer)
          .openPopup();
      }
      if (meetupBounds.length >= 2 && !activeSos) {
        map.invalidateSize({ animate: false });
        map.fitBounds(L.latLngBounds(meetupBounds), { padding: [36, 36], maxZoom: 12 });
      }
    }

    if (activeSos && isValidCoord(activeSos.lat, activeSos.lng)) {
      const sosPt = [Number(activeSos.lat), Number(activeSos.lng)];
      const pulsingIcon = L.divIcon({
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
        html: `<span class="relative flex h-7 w-7 items-center justify-center"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C0392B] opacity-75"></span><span class="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-[#C0392B] shadow-sm"></span></span>`,
      });

      L.marker(sosPt, { icon: pulsingIcon })
        .bindPopup(
          `<strong>LIVE SOS: ${escapeHtml(activeSos.member_name || "Crew Member")}</strong><br/>${escapeHtml(
            activeSos.lat
          )}, ${escapeHtml(activeSos.lng)}`
        )
        .addTo(layer)
        .openPopup();

      map.flyTo(sosPt, 13, { duration: 0.7 });
    }
  }, [enroutePins, meetupResult, activeSos]);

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
