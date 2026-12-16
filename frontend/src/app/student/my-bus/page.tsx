"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bus as BusIcon, MapPin, Navigation, Phone, Route, User } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Bus } from "@/types";

export default function MyBusPage() {
  const { user } = useAuth();
  const [bus, setBus] = useState<Bus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.assigned_bus_id) {
      setLoading(false);
      return;
    }
    apiFetch<{ bus: Bus }>(`/api/buses/${encodeURIComponent(user.assigned_bus_id)}`)
      .then((res) => setBus(res.bus))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load bus"))
      .finally(() => setLoading(false));
  }, [user?.assigned_bus_id]);

  return (
    <DashboardShell
      role="student"
      title="My Assigned Bus"
      subtitle="Route details, driver information, and quick navigation"
    >
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading assigned bus...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error}
        </div>
      ) : !bus ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <BusIcon className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            No Bus Assigned Yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Select your assigned college bus in your profile to enable one-click
            tracking.
          </p>
          <Link
            href="/student/profile"
            className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Choose My Bus
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    {bus.bus_number}
                  </h2>
                  <StatusBadge status={bus.tracking_status} />
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {bus.route_name || "Unassigned Route"}
                </p>
                {bus.route_description && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    {bus.route_description}
                  </p>
                )}
              </div>

              <Link
                href={`/student/find?bus=${encodeURIComponent(bus.bus_id)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Navigation className="h-4 w-4" />
                Track &amp; Navigate
              </Link>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> Parking Zone
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {bus.parking_zone || "Not assigned"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Last GPS Update
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {formatTimeAgo(bus.last_updated, bus.last_updated_age_seconds)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <User className="h-3.5 w-3.5" /> Driver
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {bus.driver_name || "Not configured"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Phone className="h-3.5 w-3.5" /> Driver Contact
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {bus.driver_contact || "Not configured"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Route className="h-4 w-4 text-blue-600" />
              Route Stops
            </h3>
            {bus.route?.stops && bus.route.stops.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {bus.route.stops.map((s, idx) => (
                  <li
                    key={s.stop_id || idx}
                    className="flex items-start gap-3 text-sm"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-slate-800">{s.name}</p>
                      <p className="text-xs capitalize text-slate-500">
                        {s.stop_type} stop
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                No stops configured for this route.
              </p>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
