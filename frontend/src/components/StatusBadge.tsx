import React from "react";
import type { TrackingStatus } from "@/types";

const STATUS_STYLES: Record<
  TrackingStatus,
  { label: string; dot: string; bg: string; text: string }
> = {
  active: {
    label: "Live GPS",
    dot: "bg-emerald-500",
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-700",
  },
  demo_simulation: {
    label: "DEMO Simulation",
    dot: "bg-amber-500 animate-pulse",
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-800",
  },
  stale: {
    label: "Stale Signal",
    dot: "bg-orange-500",
    bg: "bg-orange-50 border-orange-200",
    text: "text-orange-700",
  },
  disconnected: {
    label: "GPS Disconnected",
    dot: "bg-red-500",
    bg: "bg-red-50 border-red-200",
    text: "text-red-700",
  },
  inactive: {
    label: "Inactive",
    dot: "bg-slate-400",
    bg: "bg-slate-100 border-slate-200",
    text: "text-slate-600",
  },
};

export function StatusBadge({ status }: { status: TrackingStatus }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.disconnected;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg} ${cfg.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
