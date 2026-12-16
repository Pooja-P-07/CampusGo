"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";
import type {
  Bus,
  CampusConfig,
  Landmark,
  NavigationRoute,
  ParkingZone,
  PathwayNode,
  PathwaySegment,
  RestrictedArea,
} from "@/types";

interface CampusMapProps {
  campusConfig?: CampusConfig | null;
  buses?: Bus[];
  selectedBusId?: string | null;
  onSelectBus?: (bus: Bus) => void;
  landmarks?: Landmark[];
  parkingZones?: ParkingZone[];
  restrictedAreas?: RestrictedArea[];
  pathways?: { nodes: PathwayNode[]; segments: PathwaySegment[] };
  showPathways?: boolean;
  studentLocation?: { lat: number; lng: number } | null;
  walkingRoute?: NavigationRoute | null;
  manualSelectMode?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  recenterTrigger?: number;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9711, 80.0432];

const LANDMARK_COLORS: Record<string, string> = {
  academic: "#334155",
  library: "#0284c7",
  cafeteria: "#ea580c",
  auditorium: "#7c3aed",
  gate: "#0f172a",
  parking: "#4f46e5",
  sports: "#059669",
  admin: "#1e293b",
};

export function CampusMap({
  campusConfig,
  buses = [],
  selectedBusId,
  onSelectBus,
  landmarks = [],
  parkingZones = [],
  restrictedAreas = [],
  pathways,
  showPathways = false,
  studentLocation,
  walkingRoute,
  manualSelectMode = false,
  onMapClick,
  recenterTrigger = 0,
  heightClass = "h-[480px]",
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const layersRef = useRef<{
    staticLayer: L.LayerGroup | null;
    busLayer: L.LayerGroup | null;
    navLayer: L.LayerGroup | null;
  }>({ staticLayer: null, busLayer: null, navLayer: null });

  const onSelectBusRef = useRef(onSelectBus);
  onSelectBusRef.current = onSelectBus;
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const manualModeRef = useRef(manualSelectMode);
  manualModeRef.current = manualSelectMode;

  // Initialize Leaflet map once
  useEffect(() => {
    let mounted = true;
    let mapInstance: L.Map | null = null;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;

      leafletRef.current = leaflet;
      const center: [number, number] = campusConfig
        ? [campusConfig.center_lat, campusConfig.center_lng]
        : DEFAULT_CENTER;

      mapInstance = leaflet.map(containerRef.current, {
        center,
        zoom: campusConfig?.default_zoom || 18,
        minZoom: 17,
        maxZoom: 20,
        zoomControl: true,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 20,
        })
        .addTo(mapInstance);

      layersRef.current.staticLayer = leaflet.layerGroup().addTo(mapInstance);
      layersRef.current.navLayer = leaflet.layerGroup().addTo(mapInstance);
      layersRef.current.busLayer = leaflet.layerGroup().addTo(mapInstance);

      mapInstance.on("click", (e: L.LeafletMouseEvent) => {
        if (manualModeRef.current && onMapClickRef.current) {
          onMapClickRef.current(e.latlng.lat, e.latlng.lng);
        }
      });

      mapRef.current = mapInstance;
    }

    init();

    return () => {
      mounted = false;
      if (mapInstance) {
        mapInstance.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update cursor when manualSelectMode toggles
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.cursor = manualSelectMode ? "crosshair" : "";
    }
  }, [manualSelectMode]);

  // Render static campus layers (bounds, restricted areas, pathways, parking zones, landmarks)
  useEffect(() => {
    const L = leafletRef.current;
    const layer = layersRef.current.staticLayer;
    const map = mapRef.current;
    if (!L || !layer || !map) return;
    layer.clearLayers();

    if (campusConfig) {
      map.setView(
        [campusConfig.center_lat, campusConfig.center_lng],
        campusConfig.default_zoom || 18
      );
      if (campusConfig.bounds) {
        const b = campusConfig.bounds;
        const padLat = (b.north - b.south) * 0.25;
        const padLng = (b.east - b.west) * 0.25;
        map.setMaxBounds([
          [b.south - padLat, b.west - padLng],
          [b.north + padLat, b.east + padLng],
        ]);
      }
    }

    if (campusConfig?.bounds) {
      const b = campusConfig.bounds;
      L.rectangle(
        [
          [b.south, b.west],
          [b.north, b.east],
        ],
        {
          color: "#1e293b",
          weight: 1.5,
          dashArray: "6 6",
          fillOpacity: 0.02,
          interactive: false,
        }
      ).addTo(layer);
    }

    restrictedAreas.forEach((area) => {
      if (area.polygon?.length >= 3) {
        L.polygon(area.polygon, {
          color: "#dc2626",
          weight: 1.5,
          fillColor: "#ef4444",
          fillOpacity: 0.16,
        })
          .bindPopup(
            `<div class="text-xs"><strong>Restricted: ${area.name}</strong><br/>${
              area.reason || "No pedestrian access"
            }</div>`
          )
          .addTo(layer);
      }
    });

    if (showPathways && pathways?.nodes?.length && pathways?.segments?.length) {
      const nodeMap = new Map(pathways.nodes.map((n) => [n.id, n]));
      pathways.segments.forEach((seg) => {
        const u = nodeMap.get(seg.from_node);
        const v = nodeMap.get(seg.to_node);
        if (u && v) {
          L.polyline(
            [
              [u.lat, u.lng],
              [v.lat, v.lng],
            ],
            {
              color: seg.accessible ? "#64748b" : "#ef4444",
              weight: 2,
              dashArray: "4 4",
              opacity: 0.7,
            }
          ).addTo(layer);
        }
      });
    }

    parkingZones.forEach((pz) => {
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:max-content;background:#eef2ff;border:1.5px solid #4f46e5;color:#3730a3;border-radius:6px;padding:2px 6px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,0.1);">P · ${pz.code}</div>`,
        iconAnchor: [26, 10],
      });
      L.marker([pz.latitude, pz.longitude], { icon })
        .bindPopup(
          `<div class="text-xs"><strong>${pz.name}</strong><br/>Capacity: ${pz.capacity} buses<br/>${
            pz.description || ""
          }</div>`
        )
        .addTo(layer);
    });

    landmarks.forEach((lm) => {
      const color = LANDMARK_COLORS[lm.category] || "#475569";
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:max-content;display:flex;align-items:center;gap:4px;background:#ffffff;border:1.5px solid ${color};color:#0f172a;border-radius:9999px;padding:2px 7px;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 5px rgba(15,23,42,0.12);"><span style="width:6px;height:6px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span>${lm.name}</div>`,
        iconAnchor: [40, 12],
      });
      L.marker([lm.latitude, lm.longitude], { icon })
        .bindPopup(
          `<div class="text-xs"><strong>${lm.name}</strong><br/><span style="text-transform:capitalize;color:#64748b">${
            lm.category
          }</span><br/>${lm.description || ""}</div>`
        )
        .addTo(layer);
    });
  }, [campusConfig, landmarks, parkingZones, restrictedAreas, pathways, showPathways]);

  // Render Buses
  useEffect(() => {
    const L = leafletRef.current;
    const layer = layersRef.current.busLayer;
    if (!L || !layer) return;
    layer.clearLayers();

    buses.forEach((bus) => {
      if (bus.current_latitude == null || bus.current_longitude == null) return;
      const isSelected = bus.bus_id === selectedBusId;
      const statusDotColor =
        bus.tracking_status === "active"
          ? "#16a34a"
          : bus.tracking_status === "demo_simulation"
          ? "#f59e0b"
          : bus.tracking_status === "stale"
          ? "#ea580c"
          : "#ef4444";

      const bodyMain = isSelected ? "#2563eb" : "#f59e0b";
      const bodySide = isSelected ? "#1d4ed8" : "#d97706";
      const bodyRoof = isSelected ? "#60a5fa" : "#fcd34d";
      const halo = isSelected
        ? "filter: drop-shadow(0 0 8px rgba(37,99,235,0.65)); transform: scale(1.12);"
        : "filter: drop-shadow(0 3px 4px rgba(15,23,42,0.28));";

      const icon = L.divIcon({
        className: "",
        html: `<div style="width:max-content;display:flex;flex-direction:column;align-items:center;cursor:pointer;${halo}">
          <div style="display:flex;align-items:center;gap:4px;background:#0f172a;color:#ffffff;border:1.5px solid ${
            isSelected ? "#3b82f6" : "#ffffff"
          };border-radius:9999px;padding:1.5px 7px;font-size:10px;font-weight:800;letter-spacing:0.02em;white-space:nowrap;margin-bottom:2px;box-shadow:0 2px 6px rgba(15,23,42,0.35);">
            <span style="width:6px;height:6px;border-radius:9999px;background:${statusDotColor};display:inline-block;flex-shrink:0;"></span>
            <span>${bus.bus_number}</span>
          </div>
          <svg width="42" height="30" viewBox="0 0 64 46" fill="none" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="32" cy="41" rx="24" ry="4" fill="rgba(15,23,42,0.25)"/>
            <!-- 3D Roof -->
            <path d="M16 7 L46 4 L56 12 L26 15 Z" fill="${bodyRoof}" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
            <!-- 3D Side Body -->
            <path d="M26 15 L56 12 L56 29 L26 33 Z" fill="${bodySide}" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
            <!-- 3D Front Face -->
            <path d="M10 13 L26 15 L26 33 L10 30 Z" fill="${bodyMain}" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
            <!-- Roof to Front slant -->
            <path d="M16 7 L26 15 L10 13 Z" fill="${bodyRoof}" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
            <!-- Front Windshield -->
            <path d="M12 15 L24 16.5 L24 23 L12 21.5 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
            <!-- Side Windows -->
            <path d="M29 16.5 L36 15.8 L36 22 L29 22.8 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="1"/>
            <path d="M38.5 15.5 L45.5 14.8 L45.5 21 L38.5 21.8 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="1"/>
            <path d="M48 14.5 L53.5 14 L53.5 20.2 L48 20.8 Z" fill="#e0f2fe" stroke="#0f172a" stroke-width="1"/>
            <!-- Headlights -->
            <circle cx="13.5" cy="26.5" r="1.6" fill="#fef08a" stroke="#0f172a" stroke-width="0.8"/>
            <circle cx="22.5" cy="27.8" r="1.6" fill="#fef08a" stroke="#0f172a" stroke-width="0.8"/>
            <!-- Wheels -->
            <ellipse cx="32" cy="34.5" rx="4.2" ry="4.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.2"/>
            <circle cx="32" cy="34.5" r="1.6" fill="#cbd5e1"/>
            <ellipse cx="49" cy="32" rx="4.2" ry="4.5" fill="#1e293b" stroke="#0f172a" stroke-width="1.2"/>
            <circle cx="49" cy="32" r="1.6" fill="#cbd5e1"/>
          </svg>
        </div>`,
        iconAnchor: [24, 38],
      });

      const marker = L.marker([bus.current_latitude, bus.current_longitude], {
        icon,
        zIndexOffset: isSelected ? 500 : 200,
      }).addTo(layer);

      marker.bindPopup(
        `<div class="text-xs min-w-[160px]">
          <div style="font-weight:700;font-size:13px;color:#0f172a">${bus.bus_number}</div>
          <div style="color:#475569;margin-bottom:4px">${bus.route_name || "Unassigned Route"}</div>
          ${bus.parking_zone ? `<div><strong>Parking:</strong> ${bus.parking_zone}</div>` : ""}
          <div><strong>Source:</strong> ${
            bus.is_simulated ? "DEMO Simulation" : "Live GPS"
          }</div>
        </div>`
      );

      marker.on("click", () => {
        if (onSelectBusRef.current) {
          onSelectBusRef.current(bus);
        }
      });
    });
  }, [buses, selectedBusId]);

  // Render Student Location & Walking Route
  useEffect(() => {
    const L = leafletRef.current;
    const layer = layersRef.current.navLayer;
    const map = mapRef.current;
    if (!L || !layer || !map) return;
    layer.clearLayers();

    if (studentLocation) {
      const studentIcon = L.divIcon({
        className: "",
        html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
          <span class="student-pulse-ring" style="position:absolute;width:20px;height:20px;border-radius:9999px;background:rgba(37,99,235,0.4);"></span>
          <span style="width:12px;height:12px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(37,99,235,0.6);"></span>
        </div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker([studentLocation.lat, studentLocation.lng], {
        icon: studentIcon,
        zIndexOffset: 600,
      })
        .bindPopup('<div class="text-xs font-semibold">Your Location</div>')
        .addTo(layer);
    }

    if (walkingRoute?.available && walkingRoute.coordinates.length >= 2) {
      const poly = L.polyline(walkingRoute.coordinates, {
        color: "#2563eb",
        weight: 5,
        opacity: 0.9,
        lineJoin: "round",
      }).addTo(layer);

      L.polyline(walkingRoute.coordinates, {
        color: "#93c5fd",
        weight: 2,
        dashArray: "6 8",
        opacity: 0.9,
      }).addTo(layer);

      map.fitBounds(poly.getBounds(), { padding: [55, 55], maxZoom: 18 });
    }
  }, [studentLocation, walkingRoute]);

  // Recenter when requested or when selected bus changes (if no active route)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (walkingRoute?.available && walkingRoute.coordinates.length >= 2) {
      const L = leafletRef.current;
      if (L) {
        const bounds = L.latLngBounds(walkingRoute.coordinates);
        map.fitBounds(bounds, { padding: [55, 55], maxZoom: 18 });
        return;
      }
    }

    if (selectedBusId) {
      const target = buses.find((b) => b.bus_id === selectedBusId);
      if (target?.current_latitude != null && target?.current_longitude != null) {
        map.panTo([target.current_latitude, target.current_longitude], {
          animate: true,
        });
        return;
      }
    }

    if (recenterTrigger > 0 && campusConfig) {
      map.setView(
        [campusConfig.center_lat, campusConfig.center_lng],
        campusConfig.default_zoom || 17,
        { animate: true }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterTrigger, selectedBusId]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {manualSelectMode && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-[400] -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          Click anywhere on the campus map to set your starting location
        </div>
      )}
    </div>
  );
}
