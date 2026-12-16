"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Crosshair,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { CampusMap } from "@/components/CampusMap";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import { useBusWebSocket, type BusWsUpdate } from "@/lib/use-bus-websocket";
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

function FindMyBusContent() {
  const searchParams = useSearchParams();
  const initialBus = searchParams.get("bus");
  const initialQ = searchParams.get("q") || "";

  const [buses, setBuses] = useState<Bus[]>([]);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(initialBus);
  const [query, setQuery] = useState(initialQ);
  const [campusConfig, setCampusConfig] = useState<CampusConfig | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [restrictedAreas, setRestrictedAreas] = useState<RestrictedArea[]>([]);
  const [pathways, setPathways] = useState<{
    nodes: PathwayNode[];
    segments: PathwaySegment[];
  }>({ nodes: [], segments: [] });

  const [studentLocation, setStudentLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [manualSelectMode, setManualSelectMode] = useState(false);
  const [walkingRoute, setWalkingRoute] = useState<NavigationRoute | null>(null);
  const [navLoading, setNavLoading] = useState(false);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [busRes, cfgRes, lmRes, pzRes, raRes, pwRes] = await Promise.all([
          apiFetch<{ buses: Bus[] }>("/api/buses"),
          apiFetch<{ config: CampusConfig }>("/api/campus/config"),
          apiFetch<{ landmarks: Landmark[] }>("/api/campus/landmarks"),
          apiFetch<{ parking_zones: ParkingZone[] }>("/api/campus/parking-zones"),
          apiFetch<{ restricted_areas: RestrictedArea[] }>("/api/campus/restricted-areas"),
          apiFetch<{ nodes: PathwayNode[]; segments: PathwaySegment[] }>("/api/campus/pathways"),
        ]);
        if (!active) return;
        setBuses(busRes.buses);
        setCampusConfig(cfgRes.config);
        setLandmarks(lmRes.landmarks);
        setParkingZones(pzRes.parking_zones);
        setRestrictedAreas(raRes.restricted_areas);
        setPathways(pwRes);
        if (!selectedBusId && busRes.buses.length > 0) {
          setSelectedBusId(busRes.buses[0].bus_id);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
              last_updated_age_seconds: 0,
              tracking_source: upd.tracking_source,
              is_simulated: upd.is_simulated,
              tracking_status: upd.tracking_status,
            }
          : b
      )
    );
  }, []);

  const { connected } = useBusWebSocket(handleWsUpdate);

  const filteredBuses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return buses;
    return buses.filter((b) =>
      `${b.bus_id} ${b.bus_number} ${b.route_name || ""} ${b.destination || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [buses, query]);

  const selectedBus = useMemo(
    () => buses.find((b) => b.bus_id === selectedBusId) || null,
    [buses, selectedBusId]
  );

  const selectBus = (bus: Bus) => {
    setSelectedBusId(bus.bus_id);
    setWalkingRoute(null);
    apiFetch("/api/navigation/history", {
      method: "POST",
      body: JSON.stringify({
        action_type: "view",
        bus_id: bus.bus_id,
        bus_number: bus.bus_number,
        route_name: bus.route_name,
      }),
    }).catch(() => {});
  };

  const requestRoute = async (originLat: number, originLng: number, busId: string) => {
    setNavLoading(true);
    setLocError(null);
    try {
      const route = await apiFetch<NavigationRoute>("/api/navigation/route", {
        method: "POST",
        body: JSON.stringify({
          origin_lat: originLat,
          origin_lng: originLng,
          bus_id: busId,
        }),
      });
      setWalkingRoute(route);
    } catch (err) {
      setLocError(
        err instanceof Error ? err.message : "Failed to calculate walking route."
      );
    } finally {
      setNavLoading(false);
    }
  };

  const handleNavigateToBus = () => {
    if (!selectedBus) return;
    setLocError(null);

    if (studentLocation) {
      requestRoute(studentLocation.lat, studentLocation.lng, selectedBus.bus_id);
      return;
    }

    if (!navigator.geolocation) {
      setLocError(
        "Browser geolocation is not supported. Click 'Pick Start on Map' or choose a campus landmark below."
      );
      setManualSelectMode(true);
      return;
    }

    setNavLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        // Check if browser GPS is far outside demo campus (> 2km), still compute or inform user
        setStudentLocation(loc);
        requestRoute(loc.lat, loc.lng, selectedBus.bus_id);
      },
      () => {
        setNavLoading(false);
        setLocError(
          "Location permission denied or unavailable. Click anywhere on the map or pick a campus landmark as your starting point."
        );
        setManualSelectMode(true);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleManualLocation = (lat: number, lng: number) => {
    setStudentLocation({ lat, lng });
    setManualSelectMode(false);
    if (selectedBus) {
      requestRoute(lat, lng, selectedBus.bus_id);
    }
  };

  return (
    <DashboardShell
      role="student"
      title="Find My Bus & Navigate"
      subtitle="Search buses, inspect real-time GPS, and get walkable campus directions"
      wsConnected={connected}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Search + Bus List + Selected Details */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by bus # or route..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {loading ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Loading buses...
                </p>
              ) : filteredBuses.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No matching buses found.
                </p>
              ) : (
                filteredBuses.map((b) => {
                  const active = b.bus_id === selectedBusId;
                  return (
                    <button
                      key={b.bus_id}
                      onClick={() => selectBus(b)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-blue-600 bg-blue-50/70"
                          : "border-slate-100 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {b.bus_number}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {b.route_name || "Unassigned"}
                        </p>
                      </div>
                      <StatusBadge status={b.tracking_status} />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected Bus & Navigate Action */}
          {selectedBus && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {selectedBus.bus_number}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {selectedBus.route_name}
                  </p>
                </div>
                <StatusBadge status={selectedBus.tracking_status} />
              </div>

              {selectedBus.is_simulated && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  DEMO simulated GPS coordinates
                </div>
              )}

              <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Parking Zone</dt>
                  <dd className="font-semibold text-slate-800">
                    {selectedBus.parking_zone || "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="font-semibold text-slate-800">
                    {formatTimeAgo(
                      selectedBus.last_updated,
                      selectedBus.last_updated_age_seconds
                    )}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Coordinates</dt>
                  <dd className="font-mono text-slate-700">
                    {selectedBus.current_latitude != null
                      ? `${selectedBus.current_latitude.toFixed(5)}, ${selectedBus.current_longitude?.toFixed(5)}`
                      : "Unavailable"}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 space-y-2">
                <button
                  onClick={handleNavigateToBus}
                  disabled={
                    navLoading || selectedBus.current_latitude == null
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <Navigation className="h-4 w-4" />
                  {navLoading ? "Calculating Walkable Route..." : "Navigate to Bus"}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setManualSelectMode((v) => !v)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      manualSelectMode
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    {manualSelectMode ? "Cancel Pick" : "Pick Start on Map"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecenterTrigger((n) => n + 1)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    Recenter Map
                  </button>
                </div>
              </div>

              {/* Quick Campus Landmark Start Presets (helpful for indoor/denied GPS) */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Or Start From Campus Landmark
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {landmarks.slice(0, 4).map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() =>
                        handleManualLocation(lm.latitude, lm.longitude)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {lm.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {locError && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{locError}</span>
            </div>
          )}
        </div>

        {/* Right Column: Interactive Map + Turn-by-Turn Directions */}
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <CampusMap
              campusConfig={campusConfig}
              buses={buses}
              selectedBusId={selectedBusId}
              onSelectBus={selectBus}
              landmarks={landmarks}
              parkingZones={parkingZones}
              restrictedAreas={restrictedAreas}
              pathways={pathways}
              showPathways={true}
              studentLocation={studentLocation}
              walkingRoute={walkingRoute}
              manualSelectMode={manualSelectMode}
              onMapClick={handleManualLocation}
              recenterTrigger={recenterTrigger}
              heightClass="h-[460px]"
            />
          </div>

          {walkingRoute && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Footprints className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {walkingRoute.available
                        ? `Walking Route to ${selectedBus?.bus_number}`
                        : "Route Unavailable"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {walkingRoute.message}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setWalkingRoute(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title="Clear route"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {walkingRoute.available && (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl bg-blue-50 p-3">
                      <p className="text-xs font-medium text-blue-700">
                        Walking Distance
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold text-blue-900">
                        {Math.round(walkingRoute.distance_meters || 0)} m
                      </p>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-3">
                      <p className="text-xs font-medium text-blue-700">
                        Estimated Time
                      </p>
                      <p className="mt-0.5 text-xl font-extrabold text-blue-900">
                        {walkingRoute.estimated_minutes} min
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl bg-slate-50 p-3 sm:col-span-1">
                      <p className="text-xs font-medium text-slate-500">
                        Path Engine
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                        <MapPin className="h-4 w-4 text-emerald-600" />
                        Walkable Campus Paths
                      </p>
                    </div>
                  </div>

                  <ol className="mt-4 space-y-2">
                    {walkingRoute.steps.map((st, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="font-medium text-slate-800">
                            {st.instruction}
                          </span>
                        </div>
                        <span className="ml-3 shrink-0 font-mono text-slate-500">
                          <Clock className="mr-1 inline h-3 w-3" />
                          {Math.round(st.distance_meters)} m
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

export default function FindMyBusPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading bus finder...
        </div>
      }
    >
      <FindMyBusContent />
    </Suspense>
  );
}
