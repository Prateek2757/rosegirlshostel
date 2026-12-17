"use client";

import { useState, type FormEvent } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type SettingsData = {
  staff: {
    id: string;
    title: string;
    baseSalary: string;
    status: string;
    profile: { name: string; email: string | null };
  }[];
  payroll: {
    id: string;
    period: string;
    gross: string;
    deductions: string;
    status: string;
    staff: { profile: { name: string } };
  }[];
  userRoles: {
    id: string;
    role: { code: string; label: string };
    profile: { name: string; email: string | null };
  }[];
  feePlans: {
    id: string;
    roomType: string;
    monthlyFee: string;
    depositAmount: string;
    effectiveFrom: string;
  }[];
  offers: {
    id: string;
    title: string;
    discountType: string;
    value: string;
    active: boolean;
  }[];
  auditLogs: {
    id: string;
    action: string;
    entityType: string;
    occurredAt: string;
    actor: { name: string } | null;
  }[];
  profiles: { id: string; name: string; email: string | null }[];
};

export function SettingsManager() {
  const { data, loading, error, setError, reload: load } = useApiData<SettingsData>("/api/admin/settings");
  const { busyKey, isBusy, run } = useBusyAction();

  const [roleProfileId, setRoleProfileId] = useState("");
  const [roleCode, setRoleCode] = useState("WARDEN");

  const [staffProfileId, setStaffProfileId] = useState("");
  const [staffTitle, setStaffTitle] = useState("");
  const [staffSalary, setStaffSalary] = useState("22000");

  const [planRoomType, setPlanRoomType] = useState("DOUBLE");
  const [planMonthly, setPlanMonthly] = useState("15500");
  const [planDeposit, setPlanDeposit] = useState("8000");

  const resolvedRoleProfileId = roleProfileId || data?.profiles?.[0]?.id || "";
  const resolvedStaffProfileId = staffProfileId || data?.profiles?.[0]?.id || "";

  async function postSetting(payload: Record<string, unknown>, actionKey = String(payload.action)) {
    const ok = await run(actionKey, async () => {
      setError(null);
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Operation failed");
        return false;
      }
      await load();
      return true;
    });
    return Boolean(ok);
  }

  async function patchSetting(payload: Record<string, unknown>, actionKey: string) {
    await run(actionKey, async () => {
      setError(null);
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Update failed");
        return;
      }
      await load();
    });
  }

  async function handleAssignRole(e: FormEvent) {
    e.preventDefault();
    if (!resolvedRoleProfileId) return;
    await postSetting({ action: "ASSIGN_ROLE", profileId: resolvedRoleProfileId, roleCode });
  }

  async function handleAddStaff(e: FormEvent) {
    e.preventDefault();
    if (!resolvedStaffProfileId) return;
    const ok = await postSetting({
      action: "ADD_STAFF",
      profileId: resolvedStaffProfileId,
      title: staffTitle,
      joiningDate: new Date().toISOString().slice(0, 10),
      baseSalary: Number(staffSalary),
    });
    if (ok) setStaffTitle("");
  }

  async function handleUpsertFeePlan(e: FormEvent) {
    e.preventDefault();
    await postSetting({
      action: "UPSERT_FEE_PLAN",
      roomType: planRoomType,
      monthlyFee: Number(planMonthly),
      depositAmount: Number(planDeposit),
      effectiveFrom: new Date().toISOString().slice(0, 10),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Staff, Roles, Rate Plans & Audit
          </h1>
          <p className="text-sm text-muted-foreground">
            Role-based access control, staff payroll, versioned fee plans, and immutable audit
            logs.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading || !data ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading settings...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Role Assignment */}
          <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Role Access Control (RBAC)</h2>
            <form onSubmit={handleAssignRole} className="grid grid-cols-3 gap-2">
              <select
                value={resolvedRoleProfileId}
                onChange={(e) => setRoleProfileId(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.email ?? "no-email"})
                  </option>
                ))}
              </select>
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {["OWNER", "MANAGER", "ACCOUNTANT", "WARDEN", "KITCHEN_MAINTENANCE", "STUDENT", "GUARDIAN"].map(
                  (r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ),
                )}
              </select>
              <Button type="submit" size="sm" disabled={isBusy || !resolvedRoleProfileId} className="bg-[#B80B45] text-white">
                {busyKey === "ASSIGN_ROLE" && <Loader2 className="size-3.5 animate-spin" />}
                {busyKey === "ASSIGN_ROLE" ? "Assigning..." : "Assign Role"}
              </Button>
            </form>

            <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
              {data.userRoles.map((ur) => (
                <div key={ur.id} className="flex items-center justify-between rounded-lg border px-3 py-1.5">
                  <span>
                    <strong>{ur.profile.name}</strong> · {ur.role.code}
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void patchSetting({ action: "REVOKE_ROLE", id: ur.id }, `revoke-role-${ur.id}`)
                    }
                    className="text-destructive hover:underline disabled:opacity-50"
                  >
                    {busyKey === `revoke-role-${ur.id}` ? "Revoking..." : "Revoke"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Staff & Fee Plans */}
          <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Staff & Versioned Rate Plans</h2>
            <form onSubmit={handleAddStaff} className="grid grid-cols-3 gap-2">
              <select
                value={resolvedStaffProfileId}
                onChange={(e) => setStaffProfileId(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Title (e.g. Warden)"
                value={staffTitle}
                onChange={(e) => setStaffTitle(e.target.value)}
                required
                className="h-9 text-xs"
              />
              <div className="flex gap-1">
                <Input
                  type="number"
                  value={staffSalary}
                  onChange={(e) => setStaffSalary(e.target.value)}
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" variant="outline" disabled={isBusy || !resolvedStaffProfileId}>
                  {busyKey === "ADD_STAFF" ? <Loader2 className="size-3.5 animate-spin" /> : "Add"}
                </Button>
              </div>
            </form>

            <form onSubmit={handleUpsertFeePlan} className="grid grid-cols-4 gap-2 border-t pt-3">
              <div>
                <Label className="text-[11px]">Room Type</Label>
                <select
                  value={planRoomType}
                  onChange={(e) => setPlanRoomType(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                >
                  <option value="SINGLE">SINGLE</option>
                  <option value="DOUBLE">DOUBLE</option>
                  <option value="TRIPLE">TRIPLE</option>
                  <option value="QUAD">QUAD</option>
                </select>
              </div>
              <div>
                <Label className="text-[11px]">Monthly NPR</Label>
                <Input type="number" value={planMonthly} onChange={(e) => setPlanMonthly(e.target.value)} className="mt-1 h-8 text-xs" />
              </div>
              <div>
                <Label className="text-[11px]">Deposit NPR</Label>
                <Input type="number" value={planDeposit} onChange={(e) => setPlanDeposit(e.target.value)} className="mt-1 h-8 text-xs" />
              </div>
              <div className="flex items-end">
                <Button type="submit" size="sm" disabled={isBusy} className="h-8 w-full bg-[#B80B45] text-xs text-white">
                  {busyKey === "UPSERT_FEE_PLAN" && <Loader2 className="size-3.5 animate-spin" />}
                  {busyKey === "UPSERT_FEE_PLAN" ? "Saving..." : "Save Plan"}
                </Button>
              </div>
            </form>

            <div className="max-h-32 space-y-1 overflow-y-auto border-t pt-2 text-xs">
              {data.feePlans.map((fp) => (
                <div key={fp.id} className="flex justify-between">
                  <span>
                    <strong>{fp.roomType}</strong>: NPR {fp.monthlyFee}/mo (Deposit NPR{" "}
                    {fp.depositAmount})
                  </span>
                  <span className="text-muted-foreground">{fp.effectiveFrom.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Audit Trail */}
          <div className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-2">
            <h2 className="font-heading text-base font-bold">Append-Only Audit Trail</h2>
            <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between rounded-lg border px-3 py-1.5"
                >
                  <span>
                    <strong>{log.action}</strong> · {log.entityType} · Actor:{" "}
                    {log.actor?.name ?? "System / Public"}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(log.occurredAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
