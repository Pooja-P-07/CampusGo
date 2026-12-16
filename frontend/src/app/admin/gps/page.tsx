"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Play, Radio, RefreshCw, Square } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import { useBusWebSocket, type BusWsUpdate } from "@/lib/use-bus-websocket";
import type { Bus, GPSSummary } from "@/types";

export default function AdminGpsMonitoringPage() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [summary, setSummary] = useState<GPSSummary | null>(null);
  const [simRunning, setSimRunning] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiFetch<{
        summary: GPSSummary;
        simulation_running: boolean;
        buses: Bus[];
      }>("/api/gps/status");
      setBuses(res.buses);
      setSummary(res.summary);
      setSimRunning(res.simulation_running);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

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
    if (simRunning) {
      await apiFetch("/api/gps/simulation/stop", { method: "POST" });
    } else {
      await apiFetch("/api/gps/simulation/start", { method: "POST" });
    }
    await loadStatus();
  };

  return (
    <DashboardShell
      role="admin"
      title="Live GPS Monitoring"
      subtitle="Monitor hardware GPS devices, signal freshness, and DEMO simulation"
      wsConnected={connected}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-6 text-xs">
          <div>
            <p className="text-slate-400">Live Hardware GPS</p>
            <p className="text-lg font-extrabold text-emerald-700">
              {summary?.live_gps_buses ?? 0}
            </p>
          </div>
          <div>
            <p className="text-slate-400">DEMO Simulated</p>
            <p className="text-lg font-extrabold text-amber-600">
              {summary?.demo_simulated_buses ?? 0}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Stale Signals</p>
            <p className="text-lg font-extrabold text-orange-600">
              {summary?.stale_buses ?? 0}
            </p>
          </div>
          <div>
            <p className="text-slate-400">Disconnected</p>
            <p className="text-lg font-extrabold text-red-600">
              {summary?.disconnected_buses ?? 0}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadStatus}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            onClick={toggleSimulation}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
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
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Bus</th>
                <th className="px-4 py-3.5">Device ID</th>
                <th className="px-4 py-3.5">Source Mode</th>
                <th className="px-4 py-3.5">Last Coordinates</th>
                <th className="px-4 py-3.5">Signal Age</th>
                <th className="px-4 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading telemetry...
                  </td>
                </tr>
              ) : (
                buses.map((b) => (
                  <tr key={b.bus_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {b.bus_number}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {b.gps_device_id || "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Radio className="h-3.5 w-3.5 text-slate-400" />
                        {b.tracking_source === "live_gps"
                          ? "Hardware GPS"
                          : b.tracking_source === "demo_simulation"
                          ? "DEMO Simulation"
                          : "None"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {b.current_latitude != null
                        ? `${b.current_latitude.toFixed(5)}, ${b.current_longitude?.toFixed(5)}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatTimeAgo(b.last_updated, b.last_updated_age_seconds)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.tracking_status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
