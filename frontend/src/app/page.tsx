import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Navigation,
  Radio,
  Search,
  ShieldCheck,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Compass className="h-5 w-5 text-blue-400" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              CampusGo
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#benefits" className="hover:text-slate-900">
              Benefits
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-slate-50/70 py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <Radio className="h-3.5 w-3.5" />
              Real-Time GPS &amp; Campus Pedestrian Navigation
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Find Your Bus.{" "}
              <span className="text-blue-600">Find Your Way.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Don&apos;t just find where your bus is. Find exactly how to reach
              it. CampusGo locates your assigned college bus in real time and
              guides you along walkable campus paths right to its boarding bay.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
              >
                Launch Student / Admin Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Student Sign Up
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Live WebSocket GPS Updates
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Walkable Path Routing
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Zero Straight-Line Guesswork
              </span>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Bus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">BUS-21</p>
                  <p className="text-xs text-slate-500">
                    Route A — City Express (Anna Nagar)
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live Tracking
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  Parking Zone
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  North Bus Bay
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3">
                <p className="text-[11px] font-medium text-blue-700">
                  Walking Distance
                </p>
                <p className="mt-1 text-sm font-bold text-blue-900">340 m</p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3">
                <p className="text-[11px] font-medium text-blue-700">
                  Estimated Walk
                </p>
                <p className="mt-1 text-sm font-bold text-blue-900">4.2 min</p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Turn-by-Turn Campus Directions
              </p>
              <div className="flex items-center gap-2.5 text-xs text-slate-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                  1
                </span>
                Head north toward Central Library (110 m)
              </div>
              <div className="flex items-center gap-2.5 text-xs text-slate-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                  2
                </span>
                Turn right toward North Quad Junction (145 m)
              </div>
              <div className="flex items-center gap-2.5 text-xs text-slate-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                  3
                </span>
                Arrive at BUS-21 in Zone A - North Bus Bay (85 m)
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How CampusGo Works
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Three steps from classroom exit to your bus seat.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                icon: Search,
                step: "01",
                title: "Search Your Bus",
                desc: "Enter your bus number (e.g. BUS-21), route name, or destination with instant search suggestions.",
              },
              {
                icon: MapPin,
                step: "02",
                title: "View Real-Time Location",
                desc: "See exactly which campus bay or lot your bus is parked in, updated live over WebSockets.",
              },
              {
                icon: Navigation,
                step: "03",
                title: "Walk with Guided Directions",
                desc: "Click Navigate to Bus for a walkable campus route, distance in meters, and walking ETA.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="border-t border-slate-100 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built for Modern Campuses
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Hardware-ready GPS ingestion paired with campus-aware pedestrian
              routing.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Radio,
                title: "Live & Demo Modes",
                desc: "Supports real bus GPS devices via authenticated API alongside a clearly labelled Demo Simulation mode.",
              },
              {
                icon: Navigation,
                title: "Campus Path Routing",
                desc: "Routes along accessible walkways and avoids restricted lawns or construction zones.",
              },
              {
                icon: Clock,
                title: "Signal Freshness",
                desc: "Displays exact GPS update age and distinguishes active, stale, and disconnected signals.",
              },
              {
                icon: ShieldCheck,
                title: "Admin Fleet Console",
                desc: "Full CRUD for buses, routes, stops, students, landmarks, parking zones, and pathways.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <Icon className="h-6 w-6 text-blue-600" />
                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="benefits" className="py-16">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Stop Searching the Parking Lots After Class
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Whether you&apos;re a first-year day scholar unfamiliar with the
            campus or rushing from an evening lab, CampusGo gets you to your bus
            on time.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href="/login"
              className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Open CampusGo Now
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Compass className="h-4 w-4 text-blue-600" />
            CampusGo — Smart Campus Bus Locator &amp; Navigation
          </div>
          <p>&copy; {new Date().getFullYear()} CampusGo. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
