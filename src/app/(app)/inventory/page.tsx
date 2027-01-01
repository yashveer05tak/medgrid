"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button, Input, PageHeader, Panel, Select, StatusBadge } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";

interface MedicineRow {
  id: string;
  name: string;
  category: string;
  strength: string;
  manufacturer: string;
  unit: string;
  gstRate: number;
  reorderLevel: number;
  active: boolean;
  onHandQty: number;
  saleableQty: number;
  minExpiry: string | null;
  minSalePricePaise: number | null;
}

const CATEGORIES = [
  "All",
  "Analgesic",
  "Antibiotic",
  "Cardiac",
  "Diabetes",
  "Endocrine",
  "Gastro",
  "Ophthalmic",
  "Respiratory",
  "Supplement",
  "Syrup",
  "Topical",
  "Electrolyte",
  "Antihistamine",
];

export default function InventoryPage() {
  const [role, setRole] = useState<"admin" | "staff">("staff");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<MedicineRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Add Medicine drawer/inline form (Admin only)
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Analgesic",
    strength: "",
    manufacturer: "",
    unit: "Strip of 10",
    gstRate: 12 as 0 | 5 | 12 | 18,
    reorderLevel: 10,
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.role) setRole(d.user.role);
      })
      .catch(() => {});
  }, []);

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        q,
        category,
        includeInactive: String(includeInactive),
        page: String(page),
        pageSize: "20",
      });
      const res = await fetch(`/api/medicines?${params}`);
      if (!res.ok) {
        setLoadError("Could not load medicines list. Please retry.");
        return;
      }
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch {
      setLoadError("Network error while loading medicines.");
    } finally {
      setLoading(false);
    }
  }, [q, category, includeInactive, page]);

  useEffect(() => {
    const t = setTimeout(loadMedicines, 180);
    return () => clearTimeout(t);
  }, [loadMedicines]);

  async function handleCreateMedicine(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/medicines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? "Failed to create medicine");
        return;
      }
      setShowForm(false);
      setForm({
        name: "",
        category: "Analgesic",
        strength: "",
        manufacturer: "",
        unit: "Strip of 10",
        gstRate: 12,
        reorderLevel: 10,
      });
      loadMedicines();
    } catch {
      setFormError("Network error while saving medicine.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(med: MedicineRow) {
    setActionError(null);
    setTogglingId(med.id);
    try {
      const res = await fetch(`/api/medicines/${med.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !med.active }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error ?? "Could not update medicine status.");
        return;
      }
      loadMedicines();
    } catch {
      setActionError("Network error while updating medicine status.");
    } finally {
      setTogglingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div>
      <PageHeader
        title="Medicines & Stock"
        description="Searchable catalog showing physical on-hand vs. non-expired saleable quantities."
        actions={
          role === "admin" ? (
            <Button type="button" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showForm ? "Close Form" : "Add Medicine"}
            </Button>
          ) : null
        }
      />

      {showForm && role === "admin" ? (
        <Panel className="mb-6 p-5">
          <h2 className="mb-3 text-sm font-semibold text-[var(--ink-primary)]">
            Register New Medicine
          </h2>
          <form onSubmit={handleCreateMedicine} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="med-name" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Name</label>
              <Input
                id="med-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Paracetamol"
              />
            </div>
            <div>
              <label htmlFor="med-cat" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Category</label>
              <Select
                id="med-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.filter((c) => c !== "All").map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="med-strength" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Strength</label>
              <Input
                id="med-strength"
                required
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
                placeholder="e.g. 500 mg"
              />
            </div>
            <div>
              <label htmlFor="med-mfr" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Manufacturer</label>
              <Input
                id="med-mfr"
                required
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                placeholder="e.g. Cipla"
              />
            </div>
            <div>
              <label htmlFor="med-unit" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Unit</label>
              <Input
                id="med-unit"
                required
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="Strip of 10"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="med-gst" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">GST %</label>
                <Select
                  id="med-gst"
                  value={form.gstRate}
                  onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) as 0 | 5 | 12 | 18 })}
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                </Select>
              </div>
              <div>
                <label htmlFor="med-reorder" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">Reorder At</label>
                <Input
                  id="med-reorder"
                  type="number"
                  min={0}
                  value={form.reorderLevel}
                  onChange={(e) => {
                    const n = e.target.valueAsNumber;
                    setForm({ ...form, reorderLevel: Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0 });
                  }}
                  className="tabular-nums"
                />
              </div>
            </div>

            {formError ? (
              <div className="sm:col-span-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            ) : null}

            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Medicine"}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      <Panel className="mb-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <Input
              aria-label="Search medicines"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by medicine name, category, or manufacturer..."
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => {
                setIncludeInactive(e.target.checked);
                setPage(1);
              }}
            />
            Show inactive
          </label>
        </div>
      </Panel>

      {loadError || actionError ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          <span>{actionError ?? loadError}</span>
          {loadError ? (
            <Button type="button" variant="secondary" onClick={loadMedicines}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">Medicine</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Manufacturer</th>
                <th className="px-4 py-3 text-right font-medium">GST</th>
                <th className="px-4 py-3 text-right font-medium">Price (from)</th>
                <th className="px-4 py-3 text-right font-medium">On-Hand</th>
                <th className="px-4 py-3 text-right font-medium">Saleable</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {role === "admin" ? <th className="px-4 py-3 text-right font-medium">Action</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={role === "admin" ? 9 : 8} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    Loading medicines...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={role === "admin" ? 9 : 8} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No medicines match your current filter.
                  </td>
                </tr>
              ) : (
                items.map((m) => (
                  <tr key={m.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/inventory/${m.id}`}
                        className="font-medium text-[var(--ink-primary)] hover:underline"
                      >
                        {m.name}
                      </Link>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {m.strength}, {m.unit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">{m.category}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">{m.manufacturer}</td>
                    <td className="tabular-nums px-4 py-3 text-right text-xs">{m.gstRate}%</td>
                    <td className="tabular-nums px-4 py-3 text-right text-xs">
                      {m.minSalePricePaise !== null ? formatINR(m.minSalePricePaise) : "—"}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right text-xs text-[var(--ink-secondary)]">
                      {m.onHandQty}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-semibold">
                      {m.saleableQty}
                    </td>
                    <td className="px-4 py-3">
                      {!m.active ? (
                        <StatusBadge tone="neutral">Inactive</StatusBadge>
                      ) : m.saleableQty <= m.reorderLevel ? (
                        <StatusBadge tone="warning">Low Stock</StatusBadge>
                      ) : (
                        <StatusBadge tone="success">In Stock</StatusBadge>
                      )}
                    </td>
                    {role === "admin" ? (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={togglingId === m.id}
                          onClick={() => toggleActive(m)}
                          className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                        >
                          {togglingId === m.id
                            ? "Updating..."
                            : m.active
                              ? "Deactivate"
                              : "Reactivate"}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
          <span className="tabular-nums">
            Showing page {page} of {totalPages} ({total} medicines)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
