"use client";

import React from "react";
import { KeyRound, Radio, Server } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/lib/auth-context";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

  return (
    <DashboardShell
      role="admin"
      title="System Settings"
      subtitle="API endpoints, hardware GPS ingestion contract, and administrator details"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Server className="h-4 w-4 text-blue-600" />
            Backend Connection
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-400">
                REST API Base URL
              </dt>
              <dd className="mt-0.5 font-mono text-slate-800">{apiUrl}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-400">
                Signed-in Administrator
              </dt>
              <dd className="mt-0.5 text-slate-800">
                {user?.name} ({user?.email})
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Radio className="h-4 w-4 text-emerald-600" />
            Hardware GPS Ingestion Contract
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Configure bus GPS trackers to send HTTP POST requests with the{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">
              X-Device-API-Key
            </code>{" "}
            header:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-xs text-slate-100">
{`POST ${apiUrl}/api/gps/location
Header: X-Device-API-Key: <GPS_DEVICE_API_KEY>

{
  "bus_id": "BUS-21",
  "device_id": "GPS-001",
  "latitude": 12.8400,
  "longitude": 80.1500,
  "timestamp": "2026-12-15T10:30:00Z"
}`}
          </pre>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <KeyRound className="h-3.5 w-3.5" />
            Device API keys are managed via backend environment variables.
          </p>
        </div>
      </div>
    </DashboardShell>
  );
}
