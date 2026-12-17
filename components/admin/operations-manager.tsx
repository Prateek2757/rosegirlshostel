"use client";

import { useState, type FormEvent } from "react";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type OpsData = {
  leaveRequests: {
    id: string;
    startAt: string;
    endAt: string;
    reason: string | null;
    status: string;
    admission: { student: { legalName: string; phone: string | null } };
  }[];
  attendanceLogs: {
    id: string;
    direction: string;
    occurredAt: string;
    admission: { student: { legalName: string } };
  }[];
  visitors: {
    id: string;
    name: string;
    relationship: string | null;
    status: string;
    checkIn: string | null;
    admission: { student: { legalName: string } };
  }[];
  mealMenus: {
    id: string;
    mealDate: string;
    mealType: string;
    description: string;
  }[];
  announcements: {
    id: string;
    audience: string;
    title: string;
    body: string;
  }[];
  inventoryItems: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    currentQty: string;
    reorderLevel: string;
  }[];
  activeAdmissions: { id: string; student: { legalName: string } }[];
};

export function OperationsManager() {
  const { data, loading, error, setError, reload: load } = useApiData<OpsData>("/api/admin/operations");
  const { busyKey, isBusy, run } = useBusyAction();

  const [attAdmId, setAttAdmId] = useState("");
  const [attDir, setAttDir] = useState("IN");

  const [visAdmId, setVisAdmId] = useState("");
  const [visName, setVisName] = useState("");
  const [visRel, setVisRel] = useState("");

  const [mealDate, setMealDate] = useState(new Date().toISOString().slice(0, 10));
  const [mealType, setMealType] = useState("LUNCH");
  const [mealDesc, setMealDesc] = useState("");

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  const [sku, setSku] = useState("");
  const [itemName, setItemName] = useState("");
  const [unit, setUnit] = useState("kg");

  const resolvedAttAdmId = attAdmId || data?.activeAdmissions?.[0]?.id || "";
  const resolvedVisAdmId = visAdmId || data?.activeAdmissions?.[0]?.id || "";

  async function postOp(payload: Record<string, unknown>, actionKey = String(payload.action)) {
    const ok = await run(actionKey, async () => {
      setError(null);
      const res = await fetch("/api/admin/operations", {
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

  async function patchOp(payload: Record<string, unknown>, actionKey: string) {
    await run(actionKey, async () => {
      setError(null);
      const res = await fetch("/api/admin/operations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json.error ?? "Update failed");
      }
      await load();
    });
  }

  async function submitAttendance(e: FormEvent) {
    e.preventDefault();
    if (!resolvedAttAdmId) return;
    await postOp({ action: "LOG_ATTENDANCE", admissionId: resolvedAttAdmId, direction: attDir });
  }

  async function submitVisitor(e: FormEvent) {
    e.preventDefault();
    if (!resolvedVisAdmId) return;
    const ok = await postOp({
      action: "REGISTER_VISITOR",
      admissionId: resolvedVisAdmId,
      name: visName,
      relationship: visRel,
    });
    if (ok) {
      setVisName("");
      setVisRel("");
    }
  }

  async function submitMenu(e: FormEvent) {
    e.preventDefault();
    const ok = await postOp({
      action: "UPSERT_MENU",
      mealDate,
      mealType,
      description: mealDesc,
    });
    if (ok) setMealDesc("");
  }

  async function submitAnnouncement(e: FormEvent) {
    e.preventDefault();
    const ok = await postOp({
      action: "CREATE_ANNOUNCEMENT",
      audience: "ALL",
      title: annTitle,
      body: annBody,
    });
    if (ok) {
      setAnnTitle("");
      setAnnBody("");
    }
  }

  async function submitInventory(e: FormEvent) {
    e.preventDefault();
    const ok = await postOp({
      action: "CREATE_INVENTORY_ITEM",
      sku,
      name: itemName,
      unit,
      reorderLevel: 5,
    });
    if (ok) {
      setSku("");
      setItemName("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Operations, Attendance & Menu
          </h1>
          <p className="text-sm text-muted-foreground">
            Leave approvals, entry/exit register, visitor passes, weekly meals, notices, and stock.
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
          <Loader2 className="size-4 animate-spin" /> Loading operations...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Leave Requests */}
          <div className="rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Leave Requests</h2>
            <div className="mt-3 space-y-2">
              {data.leaveRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No leave requests.</p>
              ) : (
                data.leaveRequests.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{l.admission.student.legalName}</p>
                      <p className="text-muted-foreground">
                        {l.startAt.slice(0, 10)} → {l.endAt.slice(0, 10)} · {l.reason ?? ""}
                      </p>
                    </div>
                    {l.status === "PENDING" ? (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() =>
                            void patchOp(
                              { action: "DECIDE_LEAVE", leaveId: l.id, status: "APPROVED" },
                              `leave-approve-${l.id}`,
                            )
                          }
                          className="h-7 bg-emerald-600 px-2 text-white"
                        >
                          {busyKey === `leave-approve-${l.id}` ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() =>
                            void patchOp(
                              { action: "DECIDE_LEAVE", leaveId: l.id, status: "REJECTED" },
                              `leave-reject-${l.id}`,
                            )
                          }
                          className="h-7 px-2 text-destructive"
                        >
                          {busyKey === `leave-reject-${l.id}` ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <X className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    ) : (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">
                        {l.status}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Attendance & Visitors */}
          <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Gate Attendance & Visitors</h2>
            <form onSubmit={submitAttendance} className="flex flex-wrap gap-2">
              <select
                value={resolvedAttAdmId}
                onChange={(e) => setAttAdmId(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="">Select Resident...</option>
                {data.activeAdmissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.student.legalName}
                  </option>
                ))}
              </select>
              <select
                value={attDir}
                onChange={(e) => setAttDir(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="IN">IN</option>
                <option value="OUT">OUT</option>
              </select>
              <Button type="submit" size="sm" disabled={isBusy || !resolvedAttAdmId} className="bg-[#B80B45] text-white">
                {busyKey === "LOG_ATTENDANCE" && <Loader2 className="size-3.5 animate-spin" />}
                {busyKey === "LOG_ATTENDANCE" ? "Logging..." : "Log Gate"}
              </Button>
            </form>

            <form onSubmit={submitVisitor} className="grid grid-cols-3 gap-2 border-t pt-3">
              <select
                value={resolvedVisAdmId}
                onChange={(e) => setVisAdmId(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="">Resident...</option>
                {data.activeAdmissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.student.legalName}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Visitor name"
                value={visName}
                onChange={(e) => setVisName(e.target.value)}
                required
                className="h-9 text-xs"
              />
              <div className="flex gap-1">
                <Input
                  placeholder="Relation"
                  value={visRel}
                  onChange={(e) => setVisRel(e.target.value)}
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" variant="outline" disabled={isBusy || !resolvedVisAdmId}>
                  {busyKey === "REGISTER_VISITOR" && <Loader2 className="size-3.5 animate-spin" />}
                  {busyKey === "REGISTER_VISITOR" ? "Saving..." : "Check-in"}
                </Button>
              </div>
            </form>

            <div className="max-h-36 space-y-1.5 overflow-y-auto border-t pt-2 text-xs">
              {data.visitors.map((v) => (
                <div key={v.id} className="flex items-center justify-between">
                  <span>
                    <strong>{v.name}</strong> ({v.relationship ?? "Guest"}) →{" "}
                    {v.admission.student.legalName}
                  </span>
                  {v.status === "CHECKED_IN" ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void patchOp(
                          {
                            action: "UPDATE_VISITOR",
                            visitorId: v.id,
                            status: "CHECKED_OUT",
                          },
                          `visitor-out-${v.id}`,
                        )
                      }
                      className="rounded border px-2 py-0.5 text-[11px] disabled:opacity-50"
                    >
                      {busyKey === `visitor-out-${v.id}` ? "Checking out..." : "Check Out"}
                    </button>
                  ) : (
                    <span className="text-muted-foreground">{v.status}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Meal Menu */}
          <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Publish Meal Menu</h2>
            <form onSubmit={submitMenu} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" value={mealDate} onChange={(e) => setMealDate(e.target.value)} />
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                  className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
                >
                  <option value="BREAKFAST">Breakfast</option>
                  <option value="LUNCH">Lunch</option>
                  <option value="SNACKS">Snacks</option>
                  <option value="DINNER">Dinner</option>
                </select>
              </div>
              <Input
                placeholder="Menu items (e.g. Dal Bhat, Tarkari, Achar, Salad)"
                value={mealDesc}
                onChange={(e) => setMealDesc(e.target.value)}
                required
              />
              <Button type="submit" size="sm" disabled={isBusy} className="bg-[#B80B45] text-white">
                {busyKey === "UPSERT_MENU" && <Loader2 className="size-3.5 animate-spin" />}
                {busyKey === "UPSERT_MENU" ? "Publishing..." : "Publish Meal"}
              </Button>
            </form>
            <div className="max-h-40 space-y-1.5 overflow-y-auto border-t pt-2 text-xs">
              {data.mealMenus.map((m) => (
                <div key={m.id} className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                  <strong>
                    {m.mealDate.slice(0, 10)} · {m.mealType}:
                  </strong>{" "}
                  {m.description}
                </div>
              ))}
            </div>
          </div>

          {/* Announcements & Inventory */}
          <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Announcements & Kitchen Stock</h2>
            <form onSubmit={submitAnnouncement} className="space-y-2">
              <Label>New Notice</Label>
              <Input
                placeholder="Announcement title"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
              />
              <Textarea
                rows={2}
                placeholder="Notice details for residents & guardians..."
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                required
              />
              <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
                {busyKey === "CREATE_ANNOUNCEMENT" && <Loader2 className="size-3.5 animate-spin" />}
                {busyKey === "CREATE_ANNOUNCEMENT" ? "Publishing..." : "Publish Announcement"}
              </Button>
            </form>

            <form onSubmit={submitInventory} className="grid grid-cols-4 gap-2 border-t pt-3">
              <Input placeholder="SKU" value={sku} onChange={(e) => setSku(e.target.value)} required className="h-8 text-xs" />
              <Input placeholder="Item name" value={itemName} onChange={(e) => setItemName(e.target.value)} required className="col-span-2 h-8 text-xs" />
              <div className="flex gap-1">
                <Input placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} required className="h-8 text-xs" />
                <Button type="submit" size="sm" variant="outline" disabled={isBusy} className="h-8 px-2 text-xs">
                  {busyKey === "CREATE_INVENTORY_ITEM" ? <Loader2 className="size-3 animate-spin" /> : "Add"}
                </Button>
              </div>
            </form>

            <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
              {data.inventoryItems.map((it) => (
                <div key={it.id} className="flex items-center justify-between rounded border px-2 py-1">
                  <span>
                    <strong>{it.sku}</strong> · {it.name} ({it.currentQty} {it.unit})
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void postOp(
                          { action: "STOCK_MOVEMENT", itemId: it.id, kind: "RECEIPT", quantity: 5 },
                          `stock-in-${it.id}`,
                        )
                      }
                      className="rounded border px-1.5 py-0.5 text-emerald-700 disabled:opacity-50"
                    >
                      {busyKey === `stock-in-${it.id}` ? "..." : "+5"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void postOp(
                          { action: "STOCK_MOVEMENT", itemId: it.id, kind: "ISSUE", quantity: 1 },
                          `stock-out-${it.id}`,
                        )
                      }
                      className="rounded border px-1.5 py-0.5 text-amber-700 disabled:opacity-50"
                    >
                      {busyKey === `stock-out-${it.id}` ? "..." : "-1"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
