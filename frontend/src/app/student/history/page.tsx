"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, History, Navigation } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch, formatTimeAgo } from "@/lib/api";
import type { NavigationHistoryItem } from "@/types";

export default function TrackingHistoryPage() {
  const [history, setHistory] = useState<NavigationHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ history: NavigationHistoryItem[] }>("/api/navigation/history")
      .then((res) => setHistory(res.history))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      role="student"
      title="Tracking & Navigation History"
      subtitle="Previously searched buses and recent walking navigation sessions"
    >
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading history...
          </div>
        ) : history.length === 0 ? (
          <div className="p-10 text-center">
            <History className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No tracking history yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Search or navigate to a bus to see your recent sessions here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Navigation className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {item.bus_number || item.bus_id}{" "}
                      <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                        {item.action_type}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.route_name || "Campus Route"}
                      {item.distance_meters != null
                        ? ` · ${Math.round(item.distance_meters)} m (${item.estimated_minutes} min walk)`
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-slate-400">
                    {formatTimeAgo(item.created_at)}
                  </span>
                  <Link
                    href={`/student/find?bus=${encodeURIComponent(item.bus_id)}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Track
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardShell>
  );
}
