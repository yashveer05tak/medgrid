"use client";

import React, { useEffect, useState } from "react";
import { Button, Input, PageHeader, Panel, Select, StatusBadge } from "@/components/ui/primitives";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff" | "customer";
  active: boolean;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    storeName: "",
    address: "",
    phone: "",
    gstin: "",
    dlNumber: "",
    expiryWarningDays: 30,
  });
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff" as "admin" | "staff" | "customer",
  });
  const [userError, setUserError] = useState<string | null>(null);
  const [userMsg, setUserMsg] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, uRes] = await Promise.all([fetch("/api/settings"), fetch("/api/users")]);
      if (!sRes.ok || !uRes.ok) {
        setLoadError("Could not load settings or user accounts. Please retry.");
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.settings) setSettings(sData.settings);
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsers(uData.users ?? []);
      }
    } catch {
      setLoadError("Network error while loading settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    setSettingsError(null);
    const days = Number(settings.expiryWarningDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setSettingsError("Expiry warning window must be between 1 and 365 days.");
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          expiryWarningDays: days,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setSettingsError(d.error ?? "Could not save store settings.");
        return;
      }
      setSettingsMsg("Store settings saved.");
    } catch {
      setSettingsError("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setUserError(null);
    setUserMsg(null);
    setCreatingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUserError(data.error ?? "Could not create user");
        return;
      }
      setNewUser({ name: "", email: "", password: "", role: "staff" });
      setUserMsg("Account created.");
      loadAll();
    } catch {
      setUserError("Network error while creating user.");
    } finally {
      setCreatingUser(false);
    }
  }

  async function toggleUserActive(u: UserRow) {
    setUserError(null);
    setUserMsg(null);
    setTogglingUserId(u.id);
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !u.active }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setUserError(d.error ?? "Failed to update user");
        return;
      }
      loadAll();
    } catch {
      setUserError("Network error while updating user.");
    } finally {
      setTogglingUserId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Store Settings & User Accounts"
        description="Configure pharmacy invoice details, near-expiry warning window, and staff access."
      />

      {loadError ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
        >
          <span>{loadError}</span>
          <Button type="button" variant="secondary" onClick={loadAll}>
            Retry
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Panel className="p-5 lg:col-span-5">
          <h2 className="mb-4 text-sm font-semibold text-[var(--ink-primary)]">
            Store Profile &amp; Alert Window
          </h2>
          <form onSubmit={saveSettings} className="space-y-3">
            <div>
              <label htmlFor="set-name" className="mb-1 block text-xs text-[var(--ink-secondary)]">Store Name</label>
              <Input
                id="set-name"
                required
                value={settings.storeName}
                onChange={(e) => {
                  setSettingsMsg(null);
                  setSettings({ ...settings, storeName: e.target.value });
                }}
              />
            </div>
            <div>
              <label htmlFor="set-address" className="mb-1 block text-xs text-[var(--ink-secondary)]">Address</label>
              <Input
                id="set-address"
                required
                value={settings.address}
                onChange={(e) => {
                  setSettingsMsg(null);
                  setSettings({ ...settings, address: e.target.value });
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-phone" className="mb-1 block text-xs text-[var(--ink-secondary)]">Phone</label>
                <Input
                  id="set-phone"
                  required
                  value={settings.phone}
                  onChange={(e) => {
                    setSettingsMsg(null);
                    setSettings({ ...settings, phone: e.target.value });
                  }}
                />
              </div>
              <div>
                <label htmlFor="set-days" className="mb-1 block text-xs text-[var(--ink-secondary)]">
                  Expiry Warning (Days)
                </label>
                <Input
                  id="set-days"
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={settings.expiryWarningDays}
                  onChange={(e) => {
                    setSettingsMsg(null);
                    const n = e.target.valueAsNumber;
                    setSettings({
                      ...settings,
                      expiryWarningDays: Number.isFinite(n) ? Math.max(1, Math.min(365, Math.floor(n))) : 30,
                    });
                  }}
                  className="tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-gstin" className="mb-1 block text-xs text-[var(--ink-secondary)]">GSTIN</label>
                <Input
                  id="set-gstin"
                  value={settings.gstin}
                  onChange={(e) => {
                    setSettingsMsg(null);
                    setSettings({ ...settings, gstin: e.target.value });
                  }}
                />
              </div>
              <div>
                <label htmlFor="set-dl" className="mb-1 block text-xs text-[var(--ink-secondary)]">Drug License</label>
                <Input
                  id="set-dl"
                  value={settings.dlNumber}
                  onChange={(e) => {
                    setSettingsMsg(null);
                    setSettings({ ...settings, dlNumber: e.target.value });
                  }}
                />
              </div>
            </div>
            {settingsError ? (
              <p role="alert" className="text-xs font-medium text-red-700">{settingsError}</p>
            ) : settingsMsg ? (
              <p role="status" className="text-xs font-medium text-emerald-700">{settingsMsg}</p>
            ) : null}
            <Button type="submit" disabled={savingSettings || loading} className="w-full">
              {savingSettings ? "Saving..." : "Save Settings"}
            </Button>
          </form>
        </Panel>

        <Panel className="p-5 lg:col-span-7">
          <h2 className="mb-4 text-sm font-semibold text-[var(--ink-primary)]">
            Staff, Customer &amp; Administrator Accounts
          </h2>

          <form onSubmit={createUser} className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-4">
            <Input
              aria-label="New user full name"
              required
              placeholder="Full name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            />
            <Input
              aria-label="New user email"
              required
              type="email"
              placeholder="Email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            />
            <Input
              aria-label="New user password"
              required
              type="password"
              minLength={8}
              placeholder="Password (8+ chars)"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            />
            <div className="flex gap-2">
              <Select
                aria-label="New user role"
                value={newUser.role}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    role: e.target.value as "admin" | "staff" | "customer",
                  })
                }
              >
                <option value="staff">Staff</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </Select>
              <Button type="submit" disabled={creatingUser}>
                {creatingUser ? "Adding..." : "Create"}
              </Button>
            </div>
          </form>

          {userError ? (
            <p role="alert" className="mb-3 text-xs font-medium text-red-700">{userError}</p>
          ) : userMsg ? (
            <p role="status" className="mb-3 text-xs font-medium text-emerald-700">{userMsg}</p>
          ) : null}

          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-xs text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-2.5 font-medium">{u.name}</td>
                    <td className="px-3 py-2.5 text-xs text-[var(--ink-secondary)]">{u.email}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge
                        tone={
                          u.role === "admin"
                            ? "success"
                            : u.role === "staff"
                              ? "info"
                              : "neutral"
                        }
                      >
                        {u.role === "admin"
                          ? "Admin"
                          : u.role === "staff"
                            ? "Staff"
                            : "Customer"}
                      </StatusBadge>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge tone={u.active ? "success" : "neutral"}>
                        {u.active ? "Active" : "Disabled"}
                      </StatusBadge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={togglingUserId === u.id}
                        onClick={() => toggleUserActive(u)}
                        className="cursor-pointer text-xs font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                      >
                        {togglingUserId === u.id
                          ? "Updating..."
                          : u.active
                            ? "Deactivate"
                            : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
