"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bus,
  Compass,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Navigation,
  Radio,
  Route,
  Settings,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDENT_NAV: NavItem[] = [
  { label: "Home", href: "/student", icon: Home },
  { label: "Find My Bus", href: "/student/find", icon: Navigation },
  { label: "Campus Map", href: "/student/map", icon: MapIcon },
  { label: "My Bus", href: "/student/my-bus", icon: Bus },
  { label: "Tracking History", href: "/student/history", icon: History },
  { label: "Profile", href: "/student/profile", icon: UserIcon },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Bus Management", href: "/admin/buses", icon: Bus },
  { label: "Route Management", href: "/admin/routes", icon: Route },
  { label: "Student Management", href: "/admin/students", icon: Users },
  { label: "Live GPS Monitoring", href: "/admin/gps", icon: Radio },
  { label: "Campus Configuration", href: "/admin/campus", icon: MapPin },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function DashboardShell({
  role,
  title,
  subtitle,
  wsConnected,
  children,
}: {
  role: UserRole;
  title: string;
  subtitle?: string;
  wsConnected?: boolean;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace("/login");
      } else if (user.role !== role) {
        router.replace(user.role === "admin" ? "/admin" : "/student");
      }
    }
  }, [loading, user, role, router]);

  if (loading || !user || user.role !== role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">
            Loading CampusGo workspace...
          </p>
        </div>
      </div>
    );
  }

  const navItems = role === "admin" ? ADMIN_NAV : STUDENT_NAV;

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
          <Compass className="h-5 w-5" />
        </div>
        <div>
          <span className="text-base font-bold tracking-tight text-white">
            CampusGo
          </span>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {role === "admin" ? "Admin Console" : "Student Portal"}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-800/70 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
          {user.assigned_bus_id && (
            <p className="mt-1 text-xs font-medium text-blue-400">
              Assigned: {user.assigned_bus_id}
            </p>
          )}
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 left-0 w-64">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {wsConnected !== undefined && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  wsConnected
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsConnected ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                  }`}
                />
                {wsConnected ? "Live Stream" : "Reconnecting..."}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
