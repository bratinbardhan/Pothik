import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [26.92, 88.38];

function isValidCoord(lat, lng) {
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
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
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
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

    const resizeTimer = setTimeout(() => {
      if (mapRef.current === map) {
        map.invalidateSize();
      }
    }, 100);

    return () => {
      clearTimeout(resizeTimer);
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

    const ordered = [...(routes || [])].sort((a, b) => {
      const aActive = a.id === activeRouteId && !a.blocked ? 1 : 0;
      const bActive = b.id === activeRouteId && !b.blocked ? 1 : 0;
      return aActive - bActive;
    });

    ordered.forEach((route) => {
      const pts = (route.coordinates || [])
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && isValidCoord(pt[0], pt[1]))
        .map((pt) => [Number(pt[0]), Number(pt[1])]);

      if (pts.length < 2) return;
      pts.forEach((pt) => boundsPts.push(pt));

      const isBlocked = Boolean(route.blocked);
      const isActive =
        !isBlocked && (route.id === activeRouteId || (!activeRouteId && route.is_recommended));

      const style = isBlocked
        ? { color: "#C0392B", weight: 3.5, opacity: 0.75, dashArray: "6 6" }
        : isActive
        ? { color: "#2E6F40", weight: 5, opacity: 0.95 }
        : { color: "#2A4356", weight: 3.5, opacity: 0.65, dashArray: "8 7" };

      const poly = L.polyline(pts, style).addTo(layer);
      poly.bindTooltip(
        `<strong>${route.name}</strong><br/>${route.distance_km} km · ~${route.duration_min} min${
          isBlocked ? " · Blocked" : isActive ? " · Active Route" : " · Click to switch"
        }`,
        { sticky: true }
      );

      if (!isBlocked && onSelectRouteId) {
        poly.on("click", () => onSelectRouteId(route.id));
      }

      if (isActive) {
        const startPt = pts[0];
        const endPt = pts[pts.length - 1];
        L.circleMarker(startPt, {
          radius: 7,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#2A4356",
          fillOpacity: 1,
        })
          .bindPopup("<strong>Starting Point</strong>")
          .addTo(layer);

        L.circleMarker(endPt, {
          radius: 8.5,
          color: "#FFFFFF",
          weight: 2.5,
          fillColor: "#2E6F40",
          fillOpacity: 1,
        })
          .bindPopup(`<strong>Destination</strong><br/>${route.name}`)
          .addTo(layer);
      }
    });

    (enroutePins || []).forEach((pin) => {
      if (isValidCoord(pin.lat, pin.lng)) {
        boundsPts.push([Number(pin.lat), Number(pin.lng)]);
      }
    });

    if (boundsPts.length >= 2 && !activeSos) {
      map.fitBounds(L.latLngBounds(boundsPts), { padding: [38, 38], maxZoom: 12 });
    }
  }, [routes, activeRouteId, enroutePins, activeSos, onSelectRouteId]);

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

      marker.bindPopup(`<strong>${opt.destination_name}</strong><br/>${estText}`);
      if (onSelectOption) {
        marker.on("click", () => onSelectOption(opt));
      }
    });

    if (!hasRoutes && selectedOption && isValidCoord(selectedOption.lat, selectedOption.lng) && !activeSos) {
      map.flyTo([Number(selectedOption.lat), Number(selectedOption.lng)], 11, { duration: 0.6 });
    }
  }, [options, selectedOption, routes, activeSos, onSelectOption]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = overlayLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    (enroutePins || []).forEach((pin) => {
      if (!isValidCoord(pin.lat, pin.lng)) return;
      L.circleMarker([Number(pin.lat), Number(pin.lng)], {
        radius: 6.5,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#D48822",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${pin.name}</strong><br/><em>${pin.type || "En-Route Stoppage"}</em><br/>${pin.note || ""}`
        )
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
          fillOpacity: 0.9,
        })
          .bindPopup(`<strong>${orig.name}</strong><br/>From ${orig.location}`)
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
          .bindPopup(`<strong>Fair Midpoint: ${rec.name}</strong><br/>Avg ${rec.avg_eta_min} min`)
          .addTo(layer)
          .openPopup();
      }
      if (meetupBounds.length >= 2 && !activeSos) {
        map.fitBounds(L.latLngBounds(meetupBounds), { padding: [45, 45], maxZoom: 13 });
      }
    }

    if (activeSos && isValidCoord(activeSos.lat, activeSos.lng)) {
      const sosPt = [Number(activeSos.lat), Number(activeSos.lng)];
      L.circleMarker(sosPt, {
        radius: 18,
        color: "#C0392B",
        weight: 2,
        fillColor: "#C0392B",
        fillOpacity: 0.22,
      }).addTo(layer);

      L.circleMarker(sosPt, {
        radius: 9.5,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#C0392B",
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>LIVE SOS: ${activeSos.member_name}</strong><br/>${activeSos.lat}, ${activeSos.lng}`
        )
        .addTo(layer)
        .openPopup();

      map.flyTo(sosPt, 13, { duration: 0.7 });
    }
  }, [enroutePins, meetupResult, activeSos]);

  const activeRoute =
    (routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
    (routes || []).find((r) => r.is_recommended) ||
    null;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-[#2A4356]/15 bg-[#EAF0EC] shadow-sm">
      <div ref={containerRef} className="h-full min-h-[420px] w-full z-0" />

      {activeRoute && (
        <div className="pointer-events-none absolute left-3 top-3 z-[400] max-w-[82%] rounded-xl border border-[#2A4356]/15 bg-white/95 px-3 py-2 text-xs text-[#2A4356] shadow-md backdrop-blur-sm">
          <div className="font-bold text-[#2A4356]">{activeRoute.name}</div>
          <div className="text-[11px] text-[#2A4356]/70">
            {activeRoute.distance_km} km · ~{activeRoute.duration_min} min ·{" "}
            {Math.max(0, (routes || []).length - 1)} alternate routes · {(enroutePins || []).length} stoppages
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
