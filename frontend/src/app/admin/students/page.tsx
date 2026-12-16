"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";
import type { Bus, StudentAccount } from "@/types";

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentAccount[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "Student@123",
    student_id: "",
    assigned_bus_id: "BUS-21",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, bRes] = await Promise.all([
        apiFetch<{ students: StudentAccount[] }>("/api/students"),
        apiFetch<{ buses: Bus[] }>("/api/buses"),
      ]);
      setStudents(sRes.students);
      setBuses(bRes.buses);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/students", {
      method: "POST",
      body: JSON.stringify(form),
    });
    setModalOpen(false);
    setForm({
      name: "",
      email: "",
      password: "Student@123",
      student_id: "",
      assigned_bus_id: "BUS-21",
    });
    await loadAll();
  };

  const assignBus = async (studentId: string, busId: string) => {
    await apiFetch(`/api/students/${encodeURIComponent(studentId)}`, {
      method: "PUT",
      body: JSON.stringify({ assigned_bus_id: busId || null }),
    });
    await loadAll();
  };

  const toggleActive = async (s: StudentAccount) => {
    await apiFetch(`/api/students/${encodeURIComponent(s.id)}`, {
      method: "PUT",
      body: JSON.stringify({ is_active: !s.is_active }),
    });
    await loadAll();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this student account?")) return;
    await apiFetch(`/api/students/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  return (
    <DashboardShell
      role="admin"
      title="Student Management"
      subtitle="Manage registered students, bus assignments, and account status"
    >
      <div className="mb-5 flex justify-end">
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Student
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">ID</th>
                <th className="px-4 py-3.5">Assigned Bus</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {s.student_id || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={s.assigned_bus_id || ""}
                        onChange={(e) => assignBus(s.id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        <option value="">Unassigned</option>
                        {buses.map((b) => (
                          <option key={b.bus_id} value={b.bus_id}>
                            {b.bus_number}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {s.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => toggleActive(s)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {s.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => handleDelete(s.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Add Student</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <input
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Student ID (e.g. STU2026099)"
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={form.assigned_bus_id}
                onChange={(e) =>
                  setForm({ ...form, assigned_bus_id: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {buses.map((b) => (
                  <option key={b.bus_id} value={b.bus_id}>
                    {b.bus_number}
                  </option>
                ))}
              </select>
              <input
                required
                type="password"
                placeholder="Initial Password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white"
                >
                  Create Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
