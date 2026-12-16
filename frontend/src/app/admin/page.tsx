"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bus as BusIcon,
  Play,
  Radio,
  Square,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { CampusMap } from "@/components/CampusMap";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import { useBusWebSocket, type BusWsUpdate } from "@/lib/use-bus-websocket";
import type {
  Bus,
  CampusConfig,
  GPSSummary,
  Landmark,
  ParkingZone,
  RestrictedArea,
} from "@/types";

export default function AdminOverviewPage() {
  const [summary, setSummary] = useState<GPSSummary | null>(null);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [simRunning, setSimRunning] = useState(false);
  const [campusConfig, setCampusConfig] = useState<CampusConfig | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [restrictedAreas, setRestrictedAreas] = useState<RestrictedArea[]>([]);
  const [toggling, setToggling] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [statusRes, cfgRes, lmRes, pzRes, raRes] = await Promise.all([
        apiFetch<{
          summary: GPSSummary;
          simulation_running: boolean;
          buses: Bus[];
        }>("/api/gps/status"),
        apiFetch<{ config: CampusConfig }>("/api/campus/config"),
        apiFetch<{ landmarks: Landmark[] }>("/api/campus/landmarks"),
        apiFetch<{ parking_zones: ParkingZone[] }>("/api/campus/parking-zones"),
        apiFetch<{ restricted_areas: RestrictedArea[] }>("/api/campus/restricted-areas"),
      ]);
      setSummary(statusRes.summary);
      setSimRunning(statusRes.simulation_running);
      setBuses(statusRes.buses);
      setCampusConfig(cfgRes.config);
      setLandmarks(lmRes.landmarks);
      setParkingZones(pzRes.parking_zones);
      setRestrictedAreas(raRes.restricted_areas);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const toggleSimulation = async () => {
    setToggling(true);
    try {
      if (simRunning) {
        await apiFetch("/api/gps/simulation/stop", { method: "POST" });
        setSimRunning(false);
      } else {
        await apiFetch("/api/gps/simulation/start", { method: "POST" });
        setSimRunning(true);
      }
      await loadData();
    } finally {
      setToggling(false);
    }
  };

  const kpis = [
    { label: "Total Buses", value: summary?.total_buses ?? "—", icon: BusIcon, color: "text-slate-900 bg-slate-100" },
    { label: "Active Buses", value: summary?.active_buses ?? "—", icon: Wifi, color: "text-emerald-700 bg-emerald-50" },
    { label: "Inactive Buses", value: summary?.inactive_buses ?? "—", icon: WifiOff, color: "text-slate-600 bg-slate-100" },
    { label: "Students", value: summary?.total_students ?? "—", icon: Users, color: "text-blue-700 bg-blue-50" },
    { label: "GPS Connected", value: summary?.gps_connected_buses ?? "—", icon: Radio, color: "text-indigo-700 bg-indigo-50" },
    { label: "Transmitting", value: summary?.transmitting_buses ?? "—", icon: Radio, color: "text-amber-700 bg-amber-50" },
  ];

  return (
    <DashboardShell
      role="admin"
      title="Transport Overview"
      subtitle="Real-time fleet telemetry, GPS health, and campus map"
      wsConnected={connected}
    >
      {/* Simulation Control Banner */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              simRunning ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              DEMO GPS Simulation Mode:{" "}
              <span className={simRunning ? "text-amber-600" : "text-slate-500"}>
                {simRunning ? "RUNNING" : "STOPPED"}
              </span>
            </p>
            <p className="text-xs text-slate-500">
              Simulated updates are tagged as DEMO and never overwrite active live GPS hardware.
            </p>
          </div>
        </div>
        <button
          onClick={toggleSimulation}
          disabled={toggling}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
            simRunning
              ? "bg-red-600 hover:bg-red-700"
              : "bg-slate-900 hover:bg-slate-800"
          }`}
        >
          {simRunning ? (
            <>
              <Square className="h-3.5 w-3.5" /> Stop Simulation
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" /> Start Simulation
            </>
          )}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className={`inline-flex rounded-lg p-2 ${k.color}`}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                {k.value}
              </p>
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
            </div>
          );
        })}
      </div>

      {/* Live Map + Fleet Status */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Live Fleet Map
          </h2>
          <CampusMap
            campusConfig={campusConfig}
            buses={buses}
            landmarks={landmarks}
            parkingZones={parkingZones}
            restrictedAreas={restrictedAreas}
            heightClass="h-[420px]"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Fleet Telemetry
          </h2>
          <div className="space-y-2.5">
            {buses.map((b) => (
              <div
                key={b.bus_id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {b.bus_number}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      · {b.gps_device_id || "No GPS"}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {b.route_name || "Unassigned"} ·{" "}
                    {formatTimeAgo(b.last_updated, b.last_updated_age_seconds)}
                  </p>
                </div>
                <StatusBadge status={b.tracking_status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
