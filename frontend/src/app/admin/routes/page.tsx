"use client";

import React, { useEffect, useState } from "react";
import { MapPin, Plus, Trash2, X } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";
import type { BusRoute } from "@/types";

export default function AdminRoutesPage() {
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [routeName, setRouteName] = useState("");
  const [destination, setDestination] = useState("");
  const [description, setDescription] = useState("");
  const [stopsText, setStopsText] = useState("Main Gate, Academic Block A");

  const loadRoutes = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ routes: BusRoute[] }>("/api/routes");
      setRoutes(res.routes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoutes();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const stops = stopsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, idx) => ({
        name,
        latitude: 12.8406 + idx * 0.0005,
        longitude: 80.1534 + idx * 0.0004,
        stop_type: "both" as const,
        order: idx + 1,
      }));

    await apiFetch("/api/routes", {
      method: "POST",
      body: JSON.stringify({
        route_name: routeName,
        destination,
        description,
        stops,
      }),
    });
    setModalOpen(false);
    setRouteName("");
    setDestination("");
    setDescription("");
    await loadRoutes();
  };

  const handleDelete = async (routeId: string) => {
    if (!confirm(`Delete route ${routeId}?`)) return;
    await apiFetch(`/api/routes/${encodeURIComponent(routeId)}`, {
      method: "DELETE",
    });
    await loadRoutes();
  };

  return (
    <DashboardShell
      role="admin"
      title="Route Management"
      subtitle="Configure campus bus routes and pickup/drop-off stops"
    >
      <div className="mb-5 flex justify-end">
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Route
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading routes...
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {routes.map((r) => (
            <div
              key={r.route_id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    {r.route_id}
                  </span>
                  <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                    {r.route_name}
                  </h3>
                  <p className="text-xs text-slate-500">{r.description}</p>
                </div>
                <button
                  onClick={() => handleDelete(r.route_id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete route"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Stops ({r.stops.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {r.stops.map((s, idx) => (
                    <span
                      key={s.stop_id || idx}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      <MapPin className="h-3 w-3 text-blue-600" />
                      {s.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Create New Route
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Route Name
                </label>
                <input
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="Route F - Guindy Express"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Destination
                </label>
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Guindy"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Description
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Stops (comma-separated)
                </label>
                <input
                  value={stopsText}
                  onChange={(e) => setStopsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white"
                >
                  Create Route
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
