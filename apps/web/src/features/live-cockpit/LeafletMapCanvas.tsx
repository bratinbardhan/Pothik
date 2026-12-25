import { useEffect, useRef, useState } from "react";
import L, {
  type LayerGroup,
  type Map as LeafletMap,
  type TileLayer,
} from "leaflet";
import "leaflet/dist/leaflet.css";
import { Map as MapIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import type { CorridorPackBounds } from "@/sync/corridorPackManager";
import {
  computeCorridorBounds,
  TILE_LAYER_CONFIG,
  WAYPOINT_CATEGORY_META,
  type CockpitWaypoint,
  type MapLayerMode,
  type NormalizedCorridor,
} from "./corridorGeometry";
import type { ProactiveMapOverlay } from "./proactiveOverlay";

export interface LeafletMapCanvasProps {
  corridors: readonly NormalizedCorridor[];
  activeCorridorId: string | null;
  layerMode: MapLayerMode;
  waypoints: readonly CockpitWaypoint[];
  recenterNonce: number;
  proactiveOverlay?: ProactiveMapOverlay | null;
  packPreviewBounds?: CorridorPackBounds | null;
  onSelectCorridor?: (corridorId: string) => void;
  onSelectWaypoint?: (waypoint: CockpitWaypoint) => void;
  className?: string;
}

const DEFAULT_INITIAL_CENTER: [number, number] = [27.041, 88.42];
const DEFAULT_INITIAL_ZOOM = 10;

function resolveActiveCorridor(
  corridors: readonly NormalizedCorridor[],
  activeCorridorId: string | null
): NormalizedCorridor | null {
  if (corridors.length === 0) {
    return null;
  }
  if (activeCorridorId) {
    const matched = corridors.find((item) => item.id === activeCorridorId);
    if (matched) {
      return matched;
    }
  }
  return (
    corridors.find((item) => item.isPrimary && !item.isBlocked) ??
    corridors.find((item) => !item.isBlocked) ??
    corridors[0] ??
    null
  );
}

function getWaypointColor(category: CockpitWaypoint["category"]): string {
  if (category === "hospital") {
    return "#1B5E3F";
  }
  if (category === "dead_zone") {
    return "#B83227";
  }
  return WAYPOINT_CATEGORY_META[category].color;
}

export function LeafletMapCanvas({
  corridors,
  activeCorridorId,
  layerMode,
  waypoints,
  recenterNonce,
  proactiveOverlay = null,
  packPreviewBounds = null,
  onSelectCorridor,
  onSelectWaypoint,
  className,
}: LeafletMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileLayerRef = useRef<TileLayer | null>(null);
  const corridorLayerRef = useRef<LayerGroup | null>(null);
  const waypointLayerRef = useRef<LayerGroup | null>(null);
  const proactiveLayerRef = useRef<LayerGroup | null>(null);
  const packPreviewLayerRef = useRef<LayerGroup | null>(null);
  const onSelectCorridorRef = useRef(onSelectCorridor);
  const onSelectWaypointRef = useRef(onSelectWaypoint);

  const [mapUnavailable, setMapUnavailable] = useState(false);

  useEffect(() => {
    onSelectCorridorRef.current = onSelectCorridor;
  }, [onSelectCorridor]);

  useEffect(() => {
    onSelectWaypointRef.current = onSelectWaypoint;
  }, [onSelectWaypoint]);

  /* Effect 1: Initialize isolated map instance + empty layer groups once per mount */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    let mapInstance: LeafletMap | null = null;
    try {
      mapInstance = L.map(container, {
        center: DEFAULT_INITIAL_CENTER,
        zoom: DEFAULT_INITIAL_ZOOM,
        zoomControl: false,
        preferCanvas: true,
        attributionControl: true,
      });

      L.control.zoom({ position: "bottomright" }).addTo(mapInstance);

      const corridorGroup = L.layerGroup().addTo(mapInstance);
      const waypointGroup = L.layerGroup().addTo(mapInstance);

      mapRef.current = mapInstance;
      corridorLayerRef.current = corridorGroup;
      waypointLayerRef.current = waypointGroup;
      setMapUnavailable(false);
    } catch {
      mapRef.current = null;
      corridorLayerRef.current = null;
      waypointLayerRef.current = null;
      setMapUnavailable(true);
      return;
    }

    return () => {
      tileLayerRef.current = null;
      if (corridorLayerRef.current) {
        corridorLayerRef.current.clearLayers();
        corridorLayerRef.current = null;
      }
      if (waypointLayerRef.current) {
        waypointLayerRef.current.clearLayers();
        waypointLayerRef.current = null;
      }
      if (proactiveLayerRef.current) {
        proactiveLayerRef.current.clearLayers();
        proactiveLayerRef.current = null;
      }
      if (packPreviewLayerRef.current) {
        packPreviewLayerRef.current.clearLayers();
        packPreviewLayerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  /* Effect 2: Swap base tile layer cleanly without recreating map or overlay layers */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    try {
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current);
        tileLayerRef.current = null;
      }

      const config = TILE_LAYER_CONFIG[layerMode];
      const nextLayer = L.tileLayer(config.url, {
        maxZoom: config.maxZoom,
        attribution: config.attribution,
      });
      nextLayer.addTo(map);
      tileLayerRef.current = nextLayer;
    } catch {
      setMapUnavailable(true);
    }
  }, [layerMode]);

  /* Effect 3: Redraw isolated corridor polylines and start/end circle markers */
  useEffect(() => {
    const layer = corridorLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();
    const activeCorridor = resolveActiveCorridor(corridors, activeCorridorId);
    const activeId = activeCorridor?.id ?? null;

    const ordered = [...corridors].sort((a, b) => {
      if (a.id === activeId) return 1;
      if (b.id === activeId) return -1;
      return 0;
    });

    for (const corridor of ordered) {
      if (corridor.points.length < 2) {
        continue;
      }
      const isActive = corridor.id === activeId;
      const strokeColor = corridor.isBlocked
        ? "#B83227"
        : isActive
          ? "#1B5E3F"
          : "#3B5250";
      const dashArray = corridor.isBlocked
        ? "6 6"
        : isActive
          ? undefined
          : "7 5";

      const polyline = L.polyline(corridor.points, {
        color: strokeColor,
        weight: isActive ? (corridor.isBlocked ? 4 : 4.5) : corridor.isBlocked ? 3.5 : 3,
        opacity: isActive ? 0.95 : corridor.isBlocked ? 0.78 : 0.65,
        dashArray,
        lineCap: "round",
        lineJoin: "round",
      });

      polyline.bindTooltip(corridor.name, { sticky: true });
      polyline.on("click", () => {
        onSelectCorridorRef.current?.(corridor.id);
      });
      polyline.addTo(layer);
    }

    if (activeCorridor && activeCorridor.points.length >= 2) {
      const originPoint = activeCorridor.points[0];
      const destPoint = activeCorridor.points[activeCorridor.points.length - 1];

      if (originPoint) {
        L.circleMarker(originPoint, {
          radius: 7,
          fillColor: "#132625",
          color: "#FBF9F4",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 1,
        })
          .bindTooltip("Start", { direction: "top" })
          .addTo(layer);
      }

      if (destPoint) {
        L.circleMarker(destPoint, {
          radius: 8,
          fillColor: activeCorridor.isBlocked ? "#B83227" : "#1B5E3F",
          color: "#FBF9F4",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 1,
        })
          .bindTooltip("Destination", { direction: "top" })
          .addTo(layer);
      }
    }
  }, [corridors, activeCorridorId]);

  /* Effect 4: Redraw isolated waypoint circle markers */
  useEffect(() => {
    const layer = waypointLayerRef.current;
    if (!layer) {
      return;
    }

    layer.clearLayers();

    for (const waypoint of waypoints) {
      const marker = L.circleMarker([waypoint.lat, waypoint.lng], {
        radius: 6,
        fillColor: getWaypointColor(waypoint.category),
        color: "#FBF9F4",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      });

      marker.bindTooltip(`${waypoint.name} (${waypoint.elevationM}m)`, {
        direction: "top",
      });
      marker.on("click", () => {
        onSelectWaypointRef.current?.(waypoint);
      });
      marker.addTo(layer);
    }
  }, [waypoints]);

  /* Effect 5: Fit corridor bounds when corridors update or traveler requests recenter */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    try {
      const bounds = computeCorridorBounds(corridors);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
    } catch {
      // Ignore fitBounds errors during transient unmount/headless states.
    }
  }, [corridors, recenterNonce]);

  /* Effect 6: Isolated proactive disruption comparison layer (lazy-created on demand) */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    if (!proactiveOverlay || !proactiveOverlay.hasBypassProposal) {
      if (proactiveLayerRef.current) {
        proactiveLayerRef.current.clearLayers();
      }
      return;
    }

    if (!proactiveLayerRef.current) {
      proactiveLayerRef.current = L.layerGroup().addTo(map);
    }

    const layer = proactiveLayerRef.current;
    layer.clearLayers();

    if (proactiveOverlay.primaryPoints.length >= 2) {
      L.polyline(proactiveOverlay.primaryPoints, {
        color: "#B83227",
        weight: 4.5,
        opacity: 0.92,
        dashArray: "8 6",
        lineCap: "round",
        lineJoin: "round",
      })
        .bindTooltip("Primary corridor (disruption advisory)", { sticky: true })
        .addTo(layer);
    }

    if (proactiveOverlay.bypassPoints.length >= 2) {
      L.polyline(proactiveOverlay.bypassPoints, {
        color: "#1B5E3F",
        weight: 5,
        opacity: 0.98,
        lineCap: "round",
        lineJoin: "round",
      })
        .bindTooltip(
          `Proposed safer bypass (+${proactiveOverlay.extraMinutes} min)`,
          { sticky: true }
        )
        .addTo(layer);
    }

    if (proactiveOverlay.hazardMidpoint) {
      L.circleMarker(proactiveOverlay.hazardMidpoint, {
        radius: 7,
        color: "#FBF9F4",
        fillColor: "#B83227",
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.95,
      })
        .bindTooltip(proactiveOverlay.headline, { direction: "top" })
        .addTo(layer);
    }
  }, [proactiveOverlay]);

  /* Effect 7: Isolated offline pack bounding-box preview layer (lazy-created on demand) */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    if (!packPreviewBounds) {
      if (packPreviewLayerRef.current) {
        packPreviewLayerRef.current.clearLayers();
      }
      return;
    }

    if (!packPreviewLayerRef.current) {
      packPreviewLayerRef.current = L.layerGroup().addTo(map);
    }

    const layer = packPreviewLayerRef.current;
    layer.clearLayers();

    const bounds: [[number, number], [number, number]] = [
      [packPreviewBounds.south, packPreviewBounds.west],
      [packPreviewBounds.north, packPreviewBounds.east],
    ];

    L.rectangle(bounds, {
      color: "#C97A1B",
      weight: 2.5,
      dashArray: "6 5",
      fillColor: "#C97A1B",
      fillOpacity: 0.12,
    })
      .bindTooltip("Offline download corridor footprint", { sticky: true })
      .addTo(layer);

    try {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 12 });
    } catch {
      // Ignore fitBounds errors in minimal headless views.
    }
  }, [packPreviewBounds]);

  const activeCorridor = resolveActiveCorridor(corridors, activeCorridorId);
  const proactiveOverlayAttr = proactiveOverlay?.hasBypassProposal
    ? "active"
    : "none";
  const packPreviewAttr = packPreviewBounds ? "active" : "none";

  if (mapUnavailable) {
    return (
      <div
        data-testid="leaflet-map-canvas"
        data-layer-mode={layerMode}
        data-map-fallback="true"
        data-proactive-overlay={proactiveOverlayAttr}
        data-pack-preview={packPreviewAttr}
        role="img"
        aria-label="Corridor map preview"
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F1ECE1] px-6 text-center text-[#3B5250]",
          className
        )}
      >
        <MapIcon
          className="h-6 w-6 text-[#1B5E3F]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="font-serif text-base font-semibold text-[#132625]">
          Interactive map canvas unavailable in this view
        </p>
        <p className="max-w-sm text-xs leading-relaxed text-[#3B5250]">
          Corridor details, border handoff notes, and safety waypoints remain accessible in the controls below.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="leaflet-map-canvas"
      data-layer-mode={layerMode}
      data-corridor-count={corridors.length}
      data-active-corridor-id={activeCorridor?.id ?? ""}
      data-waypoint-count={waypoints.length}
      data-proactive-overlay={proactiveOverlayAttr}
      data-pack-preview={packPreviewAttr}
      className={cn("h-full w-full bg-[#F1ECE1]", className)}
    />
  );
}
