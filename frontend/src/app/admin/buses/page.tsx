"use client";

import React, { useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import type { Bus, BusRoute } from "@/types";

export default function AdminBusesPage() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    bus_id: "",
    bus_number: "",
    route_id: "",
    driver_name: "",
    driver_contact: "",
    gps_device_id: "",
    parking_zone: "",
    capacity: 45,
    is_active: true,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [bRes, rRes] = await Promise.all([
        apiFetch<{ buses: Bus[] }>("/api/buses"),
        apiFetch<{ routes: BusRoute[] }>("/api/routes"),
      ]);
      setBuses(bRes.buses);
      setRoutes(rRes.routes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditingBus(null);
    setError(null);
    setForm({
      bus_id: "",
      bus_number: "",
      route_id: routes[0]?.route_id || "",
      driver_name: "",
      driver_contact: "",
      gps_device_id: "",
      parking_zone: "Zone A - North Bus Bay",
      capacity: 45,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (b: Bus) => {
    setEditingBus(b);
    setError(null);
    setForm({
      bus_id: b.bus_id,
      bus_number: b.bus_number,
      route_id: b.route_id || "",
      driver_name: b.driver_name || "",
      driver_contact: b.driver_contact || "",
      gps_device_id: b.gps_device_id || "",
      parking_zone: b.parking_zone || "",
      capacity: b.capacity || 45,
      is_active: b.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingBus) {
        await apiFetch(`/api/buses/${encodeURIComponent(editingBus.bus_id)}`, {
          method: "PUT",
          body: JSON.stringify({
            bus_number: form.bus_number,
            route_id: form.route_id || undefined,
            driver_name: form.driver_name || undefined,
            driver_contact: form.driver_contact || undefined,
            gps_device_id: form.gps_device_id || undefined,
            parking_zone: form.parking_zone || undefined,
            capacity: Number(form.capacity),
            is_active: form.is_active,
          }),
        });
      } else {
        await apiFetch("/api/buses", {
          method: "POST",
          body: JSON.stringify({
            ...form,
            capacity: Number(form.capacity),
          }),
        });
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save bus.");
    }
  };

  const handleDelete = async (busId: string) => {
    if (!confirm(`Delete bus ${busId}?`)) return;
    await apiFetch(`/api/buses/${encodeURIComponent(busId)}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  const toggleActive = async (b: Bus) => {
    await apiFetch(`/api/buses/${encodeURIComponent(b.bus_id)}`, {
      method: "PUT",
      body: JSON.stringify({ is_active: !b.is_active }),
    });
    await loadAll();
  };

  return (
    <DashboardShell
      role="admin"
      title="Bus Management"
      subtitle="Create, edit, assign GPS devices, and enable or disable fleet buses"
    >
      <div className="mb-5 flex justify-end">
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add New Bus
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Bus</th>
                <th className="px-4 py-3.5">Route</th>
                <th className="px-4 py-3.5">Driver</th>
                <th className="px-4 py-3.5">GPS Device</th>
                <th className="px-4 py-3.5">Parking Zone</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading buses...
                  </td>
                </tr>
              ) : buses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No buses registered yet.
                  </td>
                </tr>
              ) : (
                buses.map((b) => (
                  <tr key={b.bus_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {b.bus_number}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {b.route_name || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p className="font-medium text-slate-800">
                        {b.driver_name || "—"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {b.driver_contact || ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {b.gps_device_id || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {b.parking_zone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.tracking_status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => toggleActive(b)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {b.is_active ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={() => openEdit(b)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(b.bus_id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingBus ? `Edit ${editingBus.bus_number}` : "Add New Bus"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Bus ID
                  </label>
                  <input
                    required
                    disabled={!!editingBus}
                    value={form.bus_id}
                    onChange={(e) =>
                      setForm({ ...form, bus_id: e.target.value })
                    }
                    placeholder="BUS-50"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Bus Number
                  </label>
                  <input
                    required
                    value={form.bus_number}
                    onChange={(e) =>
                      setForm({ ...form, bus_number: e.target.value })
                    }
                    placeholder="BUS-50"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Assigned Route
                </label>
                <select
                  value={form.route_id}
                  onChange={(e) =>
                    setForm({ ...form, route_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">-- Unassigned --</option>
                  {routes.map((r) => (
                    <option key={r.route_id} value={r.route_id}>
                      {r.route_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Driver Name
                  </label>
                  <input
                    value={form.driver_name}
                    onChange={(e) =>
                      setForm({ ...form, driver_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Driver Contact
                  </label>
                  <input
                    value={form.driver_contact}
                    onChange={(e) =>
                      setForm({ ...form, driver_contact: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    GPS Device ID
                  </label>
                  <input
                    value={form.gps_device_id}
                    onChange={(e) =>
                      setForm({ ...form, gps_device_id: e.target.value })
                    }
                    placeholder="GPS-050"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Parking Zone
                  </label>
                  <input
                    value={form.parking_zone}
                    onChange={(e) =>
                      setForm({ ...form, parking_zone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {editingBus ? "Save Changes" : "Create Bus"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
