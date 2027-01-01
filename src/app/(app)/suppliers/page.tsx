"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button, Input, PageHeader, Panel, StatusBadge } from "@/components/ui/primitives";

interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  active: boolean;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    gstin: "",
  });
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/suppliers");
      if (!res.ok) {
        setLoadError("Could not load suppliers list. Please retry.");
        return;
      }
      const data = await res.json();
      setSuppliers(data.suppliers ?? []);
    } catch {
      setLoadError("Network error while loading suppliers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to create supplier");
        return;
      }
      setShowForm(false);
      setForm({ name: "", contactPerson: "", phone: "", email: "", address: "", gstin: "" });
      load();
    } catch {
      setError("Network error while saving supplier.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: Supplier) {
    setError(null);
    setTogglingId(s.id);
    try {
      const res = await fetch(`/api/suppliers/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !s.active }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not update supplier status.");
        return;
      }
      load();
    } catch {
      setError("Network error while updating supplier status.");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="Manage pharmaceutical distributors and supplier status."
        actions={
          <Button type="button" onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showForm ? "Close" : "Add Supplier"}
          </Button>
        }
      />

      {showForm ? (
        <Panel className="mb-6 p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="sup-name" className="mb-1 block text-xs text-[var(--ink-secondary)]">Supplier Name</label>
              <Input id="sup-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sup-contact" className="mb-1 block text-xs text-[var(--ink-secondary)]">Contact Person</label>
              <Input id="sup-contact" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sup-phone" className="mb-1 block text-xs text-[var(--ink-secondary)]">Phone</label>
              <Input id="sup-phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sup-email" className="mb-1 block text-xs text-[var(--ink-secondary)]">Email</label>
              <Input id="sup-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sup-gstin" className="mb-1 block text-xs text-[var(--ink-secondary)]">GSTIN</label>
              <Input id="sup-gstin" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sup-addr" className="mb-1 block text-xs text-[var(--ink-secondary)]">Address</label>
              <Input id="sup-addr" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            {error ? <p role="alert" className="sm:col-span-3 text-xs text-red-700">{error}</p> : null}
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Supplier"}</Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {loadError || (!showForm && error) ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          <span>{error ?? loadError}</span>
          {loadError ? (
            <Button type="button" variant="secondary" onClick={load}>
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
                <th className="px-4 py-3 font-medium">Supplier</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">GSTIN</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    Loading suppliers...
                  </td>
                </tr>
              ) : suppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-[var(--ink-secondary)]">
                    No suppliers registered yet. Add your first supplier above.
                  </td>
                </tr>
              ) : (
              suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-canvas)]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[var(--ink-primary)]">{s.name}</p>
                    <p className="text-xs text-[var(--ink-secondary)]">{s.address}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{s.contactPerson || "—"}</td>
                  <td className="tabular-nums px-4 py-3 text-xs">{s.phone}</td>
                  <td className="tabular-nums px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {s.gstin || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={s.active ? "success" : "neutral"}>
                      {s.active ? "Active" : "Inactive"}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={togglingId === s.id}
                      onClick={() => toggleActive(s)}
                      className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                    >
                      {togglingId === s.id
                        ? "Updating..."
                        : s.active
                          ? "Deactivate"
                          : "Reactivate"}
                    </button>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
