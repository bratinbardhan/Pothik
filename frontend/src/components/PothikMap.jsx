import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

function createPinIcon(isSelected) {
  const fill = isSelected ? "#D48822" : "#2A4356";
  const ring = isSelected ? "#FDFBF7" : "#D48822";
  const size = isSelected ? 22 : 16;

  return L.divIcon({
    className: "pothik-custom-pin",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid ${ring};box-shadow:0 2px 6px rgba(42,67,86,0.45);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function MapOverlayController({
  routes = [],
  activeRouteId = "",
  options = [],
  selectedOption = null,
  selectedDest = null,
  mapFocus = null,
}) {
  const map = useMap();
  const polylineGroupRef = useRef(null);

  useEffect(() => {
    if (!polylineGroupRef.current) {
      polylineGroupRef.current = L.layerGroup().addTo(map);
    }
    const group = polylineGroupRef.current;
    group.clearLayers();

    const validRoutes = Array.isArray(routes)
      ? routes.filter((r) => Array.isArray(r?.coordinates) && r.coordinates.length >= 2)
      : [];

    if (validRoutes.length > 0) {
      const activeRoute =
        validRoutes.find((r) => r.id === activeRouteId && !r.blocked) ||
        validRoutes.find((r) => r.is_recommended && !r.blocked) ||
        validRoutes.find((r) => !r.blocked) ||
        validRoutes[0];

      // Render non-active and blocked routes first, then active route on top
      const ordered = [...validRoutes].sort((a, b) => {
        const aActive = activeRoute && a.id === activeRoute.id && !a.blocked ? 1 : 0;
        const bActive = activeRoute && b.id === activeRoute.id && !b.blocked ? 1 : 0;
        return aActive - bActive;
      });

      ordered.forEach((route) => {
        const isActive = activeRoute && route.id === activeRoute.id && !route.blocked;
        let style;
        if (route.blocked) {
          style = {
            color: "#C0392B",
            weight: 3,
            opacity: 0.65,
            dashArray: "8 6",
          };
        } else if (isActive) {
          style = {
            color: "#2E6F40",
            weight: 5,
            opacity: 0.95,
          };
        } else {
          style = {
            color: "#2A4356",
            weight: 3,
            opacity: 0.6,
            dashArray: "6 6",
          };
        }

        const polyline = L.polyline(route.coordinates, style);
        const statusTag = route.blocked ? "Blocked" : isActive ? "Active" : "Alternate";
        polyline.bindTooltip(
          `${route.name} (${route.distance_km} km, ~${route.duration_min} min) [${statusTag}]`,
          { sticky: true }
        );
        polyline.addTo(group);
      });

      if (activeRoute?.coordinates?.length >= 2) {
        const bounds = L.latLngBounds(activeRoute.coordinates);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
        }
      }
      return;
    }

    if (mapFocus?.lat != null && mapFocus?.lng != null) {
      map.flyTo([mapFocus.lat, mapFocus.lng], 11, { duration: 0.7 });
      return;
    }

    if (selectedOption?.lat != null && selectedOption?.lng != null) {
      map.flyTo([Number(selectedOption.lat), Number(selectedOption.lng)], 11, { duration: 0.7 });
      return;
    }

    const optionPoints = (Array.isArray(options) ? options : [])
      .filter((opt) => Number.isFinite(Number(opt?.lat)) && Number.isFinite(Number(opt?.lng)))
      .map((opt) => [Number(opt.lat), Number(opt.lng)]);

    if (optionPoints.length > 0) {
      const bounds = L.latLngBounds(optionPoints);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
      }
      return;
    }

    if (selectedDest?.lat != null && selectedDest?.lng != null) {
      map.flyTo([selectedDest.lat, selectedDest.lng], 11, { duration: 0.7 });
    }
  }, [routes, activeRouteId, options, selectedOption, selectedDest, mapFocus, map]);

  useEffect(() => {
    return () => {
      if (polylineGroupRef.current) {
        polylineGroupRef.current.clearLayers();
        polylineGroupRef.current.remove();
        polylineGroupRef.current = null;
      }
    };
  }, [map]);

  return null;
}

export default function PothikMap({
  destinations = [],
  selectedDest = null,
  onSelectDest,
  mapFocus = null,
  options = [],
  selectedOption = null,
  onSelectOption,
  routes = [],
  activeRouteId = "",
}) {
  const destIds = new Set((destinations || []).map((d) => String(d.id || "").toLowerCase()));
  const extraOptions = (Array.isArray(options) ? options : []).filter((opt) => {
    const lat = Number(opt?.lat);
    const lng = Number(opt?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const optId = String(opt?.destination_id || "").toLowerCase();
    return !optId || !destIds.has(optId);
  });

  return (
    <MapContainer
      center={[26.85, 88.35]}
      zoom={9}
      className="w-full h-full min-h-[420px]"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapOverlayController
        routes={routes}
        activeRouteId={activeRouteId}
        options={options}
        selectedOption={selectedOption}
        selectedDest={selectedDest}
        mapFocus={mapFocus}
      />
      {destinations.map((dest) => (
        <Marker
          key={dest.id}
          position={[dest.lat, dest.lng]}
          icon={createPinIcon(selectedDest?.id === dest.id)}
          eventHandlers={{
            click: () => onSelectDest?.(dest),
          }}
        >
          <Popup>
            <div className="text-[#2A4356] min-w-[180px]">
              <div className="font-bold text-sm">{dest.name}</div>
              <div className="text-xs text-[#2A4356]/75">
                {dest.region} | {dest.elevation_m} m
              </div>
              <div className="text-xs mt-1">{dest.summary}</div>
              <div className="text-xs font-semibold text-[#2E6F40] mt-1">
                Min Budget: INR {dest.min_budget_per_day_inr}/day
              </div>
            </div>
          </Popup>
        </Marker>
      ))}
      {extraOptions.map((opt) => {
        const key = opt._key || opt.destination_id || opt.destination_name;
        const isSel = selectedOption && (selectedOption._key === opt._key || selectedOption.destination_name === opt.destination_name);
        return (
          <Marker
            key={key}
            position={[Number(opt.lat), Number(opt.lng)]}
            icon={createPinIcon(Boolean(isSel))}
            eventHandlers={{
              click: () => onSelectOption?.(opt),
            }}
          >
            <Popup>
              <div className="text-[#2A4356] min-w-[180px]">
                <div className="font-bold text-sm">{opt.destination_name}</div>
                <div className="text-xs text-[#2A4356]/75">{opt.region}</div>
                <div className="text-xs font-semibold text-[#2E6F40] mt-1">
                  Est: INR {opt.per_person_inr}/person
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
