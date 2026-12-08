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

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toValidLatLng(pair) {
  if (!Array.isArray(pair) || pair.length < 2) return null;
  const lat = Number(pair[0]);
  const lng = Number(pair[1]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}

function MapOverlayController({
  routes = [],
  activeRouteId = "",
  options = [],
  selectedOption = null,
  selectedDest = null,
  mapFocus = null,
  meetupResult = null,
  activeSos = null,
  enroutePins = [],
}) {
  const map = useMap();
  const polylineGroupRef = useRef(null);
  const enrouteGroupRef = useRef(null);
  const meetupGroupRef = useRef(null);
  const sosGroupRef = useRef(null);

  useEffect(() => {
    if (!polylineGroupRef.current) {
      polylineGroupRef.current = L.layerGroup().addTo(map);
    }
    if (!enrouteGroupRef.current) {
      enrouteGroupRef.current = L.layerGroup().addTo(map);
    }
    if (!meetupGroupRef.current) {
      meetupGroupRef.current = L.layerGroup().addTo(map);
    }
    if (!sosGroupRef.current) {
      sosGroupRef.current = L.layerGroup().addTo(map);
    }
    return () => {
      [polylineGroupRef, enrouteGroupRef, meetupGroupRef, sosGroupRef].forEach((ref) => {
        if (ref.current) {
          ref.current.clearLayers();
          ref.current.remove();
          ref.current = null;
        }
      });
    };
  }, [map]);

  useEffect(() => {
    if (!polylineGroupRef.current) {
      polylineGroupRef.current = L.layerGroup().addTo(map);
    }
    const group = polylineGroupRef.current;
    group.clearLayers();

    const validRoutes = Array.isArray(routes)
      ? routes
          .map((r) => ({
            ...r,
            coordinates: Array.isArray(r?.coordinates)
              ? r.coordinates.map(toValidLatLng).filter(Boolean)
              : [],
          }))
          .filter((r) => r.coordinates.length >= 2)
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
          `${escapeHtml(route.name)} (${escapeHtml(route.distance_km)} km, ~${escapeHtml(route.duration_min)} min) [${statusTag}]`,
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

    const focusLat = Number(mapFocus?.lat);
    const focusLng = Number(mapFocus?.lng);
    if (Number.isFinite(focusLat) && Number.isFinite(focusLng)) {
      map.flyTo([focusLat, focusLng], 11, { duration: 0.7 });
      return;
    }

    const optLat = Number(selectedOption?.lat);
    const optLng = Number(selectedOption?.lng);
    if (Number.isFinite(optLat) && Number.isFinite(optLng)) {
      map.flyTo([optLat, optLng], 11, { duration: 0.7 });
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

    const destLat = Number(selectedDest?.lat);
    const destLng = Number(selectedDest?.lng);
    if (Number.isFinite(destLat) && Number.isFinite(destLng)) {
      map.flyTo([destLat, destLng], 11, { duration: 0.7 });
    }
  }, [routes, activeRouteId, options, selectedOption, selectedDest, mapFocus, map]);

  useEffect(() => {
    if (!enrouteGroupRef.current) {
      enrouteGroupRef.current = L.layerGroup().addTo(map);
    }
    const layer = enrouteGroupRef.current;
    layer.clearLayers();

    (Array.isArray(enroutePins) ? enroutePins : []).forEach((pin) => {
      const lat = Number(pin?.lat);
      const lng = Number(pin?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      L.circleMarker([lat, lng], {
        radius: 6,
        color: "#FDFBF7",
        weight: 2,
        fillColor: "#D48822",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${escapeHtml(pin.name || "En-Route Stop")}</strong>` +
            (pin.type ? `<br/><em>${escapeHtml(pin.type)}</em>` : "") +
            (pin.note ? `<br/>${escapeHtml(pin.note)}` : "")
        )
        .addTo(layer);
    });
  }, [enroutePins, map]);

  useEffect(() => {
    if (!meetupGroupRef.current) {
      meetupGroupRef.current = L.layerGroup().addTo(map);
    }
    const layer = meetupGroupRef.current;
    layer.clearLayers();

    if (!meetupResult) return;

    const boundsPts = [];
    (meetupResult.origins || []).forEach((orig) => {
      const lat = Number(orig?.lat);
      const lng = Number(orig?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      boundsPts.push([lat, lng]);
      L.circleMarker([lat, lng], {
        radius: 7,
        color: "#FDFBF7",
        weight: 2,
        fillColor: "#2A4356",
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${escapeHtml(orig.name || "Friend")}</strong><br/>Origin: ${escapeHtml(orig.location || "")}`
        )
        .addTo(layer);
    });

    const rec = meetupResult.recommended;
    if (rec && Number.isFinite(Number(rec.lat)) && Number.isFinite(Number(rec.lng))) {
      const rLat = Number(rec.lat);
      const rLng = Number(rec.lng);
      boundsPts.push([rLat, rLng]);
      const recMarker = L.circleMarker([rLat, rLng], {
        radius: 11,
        color: "#FDFBF7",
        weight: 3,
        fillColor: "#D48822",
        fillOpacity: 0.98,
      })
        .bindPopup(
          `<strong>Fairest Meet-Up: ${escapeHtml(rec.name)}</strong><br/>Avg ETA: ${escapeHtml(rec.avg_eta_min)} min (Spread: ${escapeHtml(rec.eta_spread_min)} min)`
        )
        .addTo(layer);
      recMarker.openPopup();
    }

    if (boundsPts.length >= 2 && !activeSos) {
      const bounds = L.latLngBounds(boundsPts);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 12 });
      }
    }
  }, [meetupResult, activeSos, map]);

  useEffect(() => {
    if (!sosGroupRef.current) {
      sosGroupRef.current = L.layerGroup().addTo(map);
    }
    const layer = sosGroupRef.current;
    layer.clearLayers();

    if (activeSos && Number.isFinite(Number(activeSos.lat)) && Number.isFinite(Number(activeSos.lng))) {
      const sLat = Number(activeSos.lat);
      const sLng = Number(activeSos.lng);
      L.circleMarker([sLat, sLng], {
        radius: 18,
        color: "#C0392B",
        weight: 2,
        fillColor: "#C0392B",
        fillOpacity: 0.22,
      }).addTo(layer);

      const sosPin = L.circleMarker([sLat, sLng], {
        radius: 10,
        color: "#FDFBF7",
        weight: 2.5,
        fillColor: "#C0392B",
        fillOpacity: 1,
      })
        .bindPopup(`SOS: ${escapeHtml(activeSos.member_name)} (${escapeHtml(sLat)}, ${escapeHtml(sLng)})`)
        .addTo(layer);
      sosPin.openPopup();
      map.flyTo([sLat, sLng], 13, { duration: 0.7 });
    }
  }, [activeSos, map]);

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
  meetupResult = null,
  activeSos = null,
  enroutePins = [],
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
        meetupResult={meetupResult}
        activeSos={activeSos}
        enroutePins={enroutePins}
      />
      {(Array.isArray(destinations) ? destinations : [])
        .filter((dest) => Number.isFinite(Number(dest?.lat)) && Number.isFinite(Number(dest?.lng)))
        .map((dest) => (
        <Marker
          key={dest.id}
          position={[Number(dest.lat), Number(dest.lng)]}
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
