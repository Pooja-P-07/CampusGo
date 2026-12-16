"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bus as BusIcon,
  Clock,
  History,
  MapPin,
  Navigation,
  Search,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { CampusMap } from "@/components/CampusMap";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useBusWebSocket, type BusWsUpdate } from "@/lib/use-bus-websocket";
import type {
  Bus,
  CampusConfig,
  Landmark,
  NavigationHistoryItem,
  ParkingZone,
  RestrictedArea,
} from "@/types";

export default function StudentHomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [buses, setBuses] = useState<Bus[]>([]);
  const [campusConfig, setCampusConfig] = useState<CampusConfig | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [restrictedAreas, setRestrictedAreas] = useState<RestrictedArea[]>([]);
  const [history, setHistory] = useState<NavigationHistoryItem[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [busRes, cfgRes, lmRes, pzRes, raRes, histRes] = await Promise.all([
          apiFetch<{ buses: Bus[] }>("/api/buses"),
          apiFetch<{ config: CampusConfig }>("/api/campus/config"),
          apiFetch<{ landmarks: Landmark[] }>("/api/campus/landmarks"),
          apiFetch<{ parking_zones: ParkingZone[] }>("/api/campus/parking-zones"),
          apiFetch<{ restricted_areas: RestrictedArea[] }>("/api/campus/restricted-areas"),
          apiFetch<{ history: NavigationHistoryItem[] }>("/api/navigation/history"),
        ]);
        if (!active) return;
        setBuses(busRes.buses);
        setCampusConfig(cfgRes.config);
        setLandmarks(lmRes.landmarks);
        setParkingZones(pzRes.parking_zones);
        setRestrictedAreas(raRes.restricted_areas);
        setHistory(histRes.history);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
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

  const assignedBus = useMemo(
    () => buses.find((b) => b.bus_id === user?.assigned_bus_id) || null,
    [buses, user?.assigned_bus_id]
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return buses
      .filter((b) =>
        `${b.bus_id} ${b.bus_number} ${b.route_name || ""} ${b.destination || ""}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [buses, query]);

  const anySimulated = buses.some((b) => b.is_simulated && b.is_active);

  return (
    <DashboardShell
      role="student"
      title={`Welcome back, ${user?.name?.split(" ")[0] || "Student"}`}
      subtitle={campusConfig?.campus_name || "CampusGo Student Portal"}
      wsConnected={connected}
    >
      {anySimulated && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>DEMO SIMULATION MODE:</strong> Bus coordinates shown with
            the amber DEMO badge are simulated for demonstration purposes.
          </span>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Prominent Smart Bus Search */}
      <div className="relative mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
          Find Your Bus
        </label>
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by bus number (e.g. BUS-21), route name (e.g. Route A), or destination..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-3 pl-11 pr-28 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
          />
          <Link
            href={
              query.trim()
                ? `/student/find?q=${encodeURIComponent(query.trim())}`
                : "/student/find"
            }
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            Search
          </Link>
        </div>

        {query.trim() && (
          <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            {suggestions.length === 0 ? (
              <div className="px-4 py-3 text-sm text-slate-500">
                No buses matched &ldquo;{query}&rdquo;. Try BUS-21 or Route A.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {suggestions.map((b) => (
                  <li key={b.bus_id}>
                    <button
                      onClick={() =>
                        router.push(`/student/find?bus=${encodeURIComponent(b.bus_id)}`)
                      }
                      className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {b.bus_number}{" "}
                          <span className="font-normal text-slate-500">
                            · {b.route_name || "Unassigned Route"}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.parking_zone || "Campus Transit"}
                        </p>
                      </div>
                      <StatusBadge status={b.tracking_status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Assigned Bus + Quick Stats */}
      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Your Assigned Bus
              </p>
              {loading ? (
                <p className="mt-2 text-sm text-slate-500">Loading bus info...</p>
              ) : assignedBus ? (
                <>
                  <div className="mt-1.5 flex items-center gap-3">
                    <h2 className="text-2xl font-extrabold text-slate-900">
                      {assignedBus.bus_number}
                    </h2>
                    <StatusBadge status={assignedBus.tracking_status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {assignedBus.route_name || "Route not assigned"}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  No bus assigned yet.{" "}
                  <Link
                    href="/student/profile"
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Select your bus in Profile
                  </Link>
                </p>
              )}
            </div>

            {assignedBus && (
              <Link
                href={`/student/find?bus=${encodeURIComponent(assignedBus.bus_id)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                <Navigation className="h-4 w-4" />
                Navigate to Bus
              </Link>
            )}
          </div>

          {assignedBus && (
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-xs">
                <MapPin className="h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-slate-400">Parking Zone</p>
                  <p className="font-semibold text-slate-800">
                    {assignedBus.parking_zone || "Not specified"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-xs">
                <Clock className="h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-slate-400">Last Updated</p>
                  <p className="font-semibold text-slate-800">
                    {formatTimeAgo(
                      assignedBus.last_updated,
                      assignedBus.last_updated_age_seconds
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-xs">
                <BusIcon className="h-4 w-4 text-slate-400" />
                <div>
                  <p className="text-slate-400">Driver</p>
                  <p className="font-semibold text-slate-800">
                    {assignedBus.driver_name || "Assigned"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Recent Tracking History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <History className="h-4 w-4 text-blue-600" />
              Recent Activity
            </h3>
            <Link
              href="/student/history"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View all
            </Link>
          </div>
          {history.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No recent bus searches or navigation sessions yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {history.slice(0, 4).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {item.bus_number || item.bus_id}
                    </p>
                    <p className="text-slate-500 capitalize">
                      {item.action_type}
                      {item.distance_meters
                        ? ` · ${Math.round(item.distance_meters)} m`
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/student/find?bus=${encodeURIComponent(item.bus_id)}`}
                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Live Campus Map */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Live Campus Map
            </h3>
            <p className="text-xs text-slate-500">
              Click any bus marker to inspect or start walking navigation.
            </p>
          </div>
          <Link
            href="/student/map"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Full-screen map
          </Link>
        </div>
        <CampusMap
          campusConfig={campusConfig}
          buses={buses}
          selectedBusId={assignedBus?.bus_id}
          onSelectBus={(b) =>
            router.push(`/student/find?bus=${encodeURIComponent(b.bus_id)}`)
          }
          landmarks={landmarks}
          parkingZones={parkingZones}
          restrictedAreas={restrictedAreas}
          heightClass="h-[420px]"
        />
      </div>
    </DashboardShell>
  );
}
