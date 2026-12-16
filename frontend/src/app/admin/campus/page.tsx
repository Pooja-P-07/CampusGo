"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, MapPin, Plus, Save, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";
import type { CampusConfig, Landmark, ParkingZone } from "@/types";

export default function AdminCampusConfigPage() {
  const [config, setConfig] = useState<CampusConfig | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [parkingZones, setParkingZones] = useState<ParkingZone[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [newLm, setNewLm] = useState({
    name: "",
    category: "academic",
    latitude: "12.8406",
    longitude: "80.1534",
  });

  const [newPz, setNewPz] = useState({
    name: "",
    code: "",
    latitude: "12.8420",
    longitude: "80.1530",
    capacity: "10",
  });

  const loadAll = async () => {
    const [cfgRes, lmRes, pzRes] = await Promise.all([
      apiFetch<{ config: CampusConfig }>("/api/campus/config"),
      apiFetch<{ landmarks: Landmark[] }>("/api/campus/landmarks"),
      apiFetch<{ parking_zones: ParkingZone[] }>("/api/campus/parking-zones"),
    ]);
    setConfig(cfgRes.config);
    setLandmarks(lmRes.landmarks);
    setParkingZones(pzRes.parking_zones);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSavedMsg(null);
    await apiFetch("/api/campus/config", {
      method: "PUT",
      body: JSON.stringify(config),
    });
    setSavedMsg("Campus configuration saved.");
  };

  const addLandmark = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/campus/landmarks", {
      method: "POST",
      body: JSON.stringify({
        name: newLm.name,
        category: newLm.category,
        latitude: parseFloat(newLm.latitude),
        longitude: parseFloat(newLm.longitude),
      }),
    });
    setNewLm({ name: "", category: "academic", latitude: "12.8406", longitude: "80.1534" });
    await loadAll();
  };

  const deleteLandmark = async (id: string) => {
    await apiFetch(`/api/campus/landmarks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  const addParkingZone = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/campus/parking-zones", {
      method: "POST",
      body: JSON.stringify({
        name: newPz.name,
        code: newPz.code,
        latitude: parseFloat(newPz.latitude),
        longitude: parseFloat(newPz.longitude),
        capacity: parseInt(newPz.capacity, 10) || 10,
      }),
    });
    setNewPz({ name: "", code: "", latitude: "12.8420", longitude: "80.1530", capacity: "10" });
    await loadAll();
  };

  const deleteParkingZone = async (id: string) => {
    await apiFetch(`/api/campus/parking-zones/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  return (
    <DashboardShell
      role="admin"
      title="Campus Configuration"
      subtitle="Configure campus map center, boundaries, landmarks, and bus parking zones"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Campus Center & Name */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Campus Map Settings
          </h2>
          {config && (
            <form onSubmit={saveConfig} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Campus Name
                </label>
                <input
                  value={config.campus_name}
                  onChange={(e) =>
                    setConfig({ ...config, campus_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Center Lat
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={config.center_lat}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        center_lat: parseFloat(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Center Lng
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={config.center_lng}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        center_lng: parseFloat(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Zoom
                  </label>
                  <input
                    type="number"
                    min={14}
                    max={19}
                    value={config.default_zoom}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        default_zoom: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {savedMsg && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {savedMsg}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Save className="h-4 w-4" />
                Save Campus Config
              </button>
            </form>
          )}
        </div>

        {/* Parking Zones */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Bus Parking Zones ({parkingZones.length})
          </h2>
          <form onSubmit={addParkingZone} className="mt-3 grid grid-cols-4 gap-2">
            <input
              required
              placeholder="Zone Name"
              value={newPz.name}
              onChange={(e) => setNewPz({ ...newPz, name: e.target.value })}
              className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Code (PZ-E)"
              value={newPz.code}
              onChange={(e) => setNewPz({ ...newPz, code: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          <ul className="mt-4 max-h-52 space-y-2 overflow-y-auto">
            {parkingZones.map((pz) => (
              <li
                key={pz.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{pz.code}</span> ·{" "}
                  {pz.name}
                </div>
                <button
                  onClick={() => deleteParkingZone(pz.id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Landmarks */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            Campus Landmarks ({landmarks.length})
          </h2>
          <form
            onSubmit={addLandmark}
            className="mt-3 grid gap-2 sm:grid-cols-5"
          >
            <input
              required
              placeholder="Landmark Name"
              value={newLm.name}
              onChange={(e) => setNewLm({ ...newLm, name: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={newLm.category}
              onChange={(e) => setNewLm({ ...newLm, category: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="academic">Academic</option>
              <option value="library">Library</option>
              <option value="cafeteria">Cafeteria</option>
              <option value="auditorium">Auditorium</option>
              <option value="gate">Main Gate</option>
              <option value="parking">Parking</option>
            </select>
            <input
              required
              placeholder="Lat, Lng"
              value={`${newLm.latitude}, ${newLm.longitude}`}
              onChange={(e) => {
                const [la, ln] = e.target.value.split(",").map((v) => v.trim());
                setNewLm({
                  ...newLm,
                  latitude: la || "12.8406",
                  longitude: ln || "80.1534",
                });
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Landmark
            </button>
          </form>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {landmarks.map((lm) => (
              <div
                key={lm.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-blue-600" />
                  <div>
                    <p className="font-bold text-slate-900">{lm.name}</p>
                    <p className="capitalize text-slate-500">{lm.category}</p>
                  </div>
                </div>
                <button
                  onClick={() => deleteLandmark(lm.id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
