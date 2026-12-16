"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, Layers, LocateFixed, Map as MapIcon } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { CampusMap } from "@/components/CampusMap";
import { apiFetch } from "@/lib/api";
import { useBusWebSocket, type BusWsUpdate } from "@/lib/use-bus-websocket";
import type {
  Bus,
  CampusConfig,
  Landmark,
  ParkingZone,
  PathwayNode,
  PathwaySegment,
  RestrictedArea,
} from "@/types";

export default function StudentCampusMapPage() {
  const router = useRouter();
  const [buses, setBuses] = useState<Bus[]>([]);
  const [campusConfig, setCampusConfig] = useState<CampusConfig | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [restrictedAreas, setRestrictedAreas] = useState<RestrictedArea[]>([]);
  const [pathways, setPathways] = useState<{
    nodes: PathwayNode[];
    segments: PathwaySegment[];
  }>({ nodes: [], segments: [] });
  const [showPathways, setShowPathways] = useState(true);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [viewMode, setViewMode] = useState<"interactive" | "grid">("interactive");

  useEffect(() => {
    Promise.all([
      apiFetch<{ buses: Bus[] }>("/api/buses"),
      apiFetch<{ config: CampusConfig }>("/api/campus/config"),
      apiFetch<{ landmarks: Landmark[] }>("/api/campus/landmarks"),
      apiFetch<{ parking_zones: ParkingZone[] }>("/api/campus/parking-zones"),
      apiFetch<{ restricted_areas: RestrictedArea[] }>("/api/campus/restricted-areas"),
      apiFetch<{ nodes: PathwayNode[]; segments: PathwaySegment[] }>("/api/campus/pathways"),
    ])
      .then(([b, c, l, p, r, pw]) => {
        setBuses(b.buses);
        setCampusConfig(c.config);
        setLandmarks(l.landmarks);
        setParkingZones(p.parking_zones);
        setRestrictedAreas(r.restricted_areas);
        setPathways(pw);
      })
      .catch(() => {});
  }, []);

  const handleWsUpdate = useCallback((upd: BusWsUpdate) => {
    setBuses((prev) =>
      prev.map((b) =>
        b.bus_id === upd.bus_id
          ? {
              ...b,
              current_latitude: upd.latitude,
              current_longitude: upd.longitude,
              last_updated: upd.timestamp,
              tracking_status: upd.tracking_status,
              is_simulated: upd.is_simulated,
            }
          : b
      )
    );
  }, []);

  const { connected } = useBusWebSocket(handleWsUpdate);

  return (
    <DashboardShell
      role="student"
      title="Interactive Campus Map"
      subtitle={campusConfig?.campus_name || "Explore buildings, parking bays, and live buses"}
      wsConnected={connected}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Live GPS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> DEMO Bus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500/40 border border-red-500" /> Restricted Area
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-100 border border-indigo-600" /> Parking Zone
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              onClick={() => setViewMode("interactive")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "interactive"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Live GPS Map
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "grid"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              CITAR Bus Grid
            </button>
          </div>
          {viewMode === "interactive" && (
            <>
              <button
                onClick={() => setShowPathways((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  showPathways
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {showPathways ? "Hide Walkways" : "Show Walkways"}
              </button>
              <button
                onClick={() => setRecenterTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Recenter
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === "interactive" ? (
        <CampusMap
          campusConfig={campusConfig}
          buses={buses}
          onSelectBus={(b) =>
            router.push(`/student/find?bus=${encodeURIComponent(b.bus_id)}`)
          }
          landmarks={landmarks}
          parkingZones={parkingZones}
          restrictedAreas={restrictedAreas}
          pathways={pathways}
          showPathways={showPathways}
          recenterTrigger={recenterTrigger}
          heightClass="h-[calc(100vh-210px)] min-h-[480px]"
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                CITAR Campus — Official Bus Identification Map
              </h2>
              <p className="text-xs text-slate-500">
                Alteration notice: Route No.91 students can use Route No.90 @ 3:15 PM trip.
              </p>
            </div>
          </div>
          <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/citar-bus-map.jpg"
              alt="CITAR Campus Bus Identification Map"
              className="mx-auto max-w-full rounded-lg"
            />
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
