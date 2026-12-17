"use client";

import { useState, type FormEvent } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type RequestsData = {
  complaints: {
    id: string;
    category: string;
    subject: string;
    body: string;
    priority: string;
    status: string;
    events: { id: string; status: string; message: string | null; actor: { name: string } }[];
  }[];
  roomChangeRequests: { id: string; preferredType: string | null; reason: string; status: string }[];
  checkoutRequests: { id: string; requestedDate: string; reason: string | null; status: string }[];
  visitors: { id: string; name: string; relationship: string | null; status: string }[];
};

export function StudentRequestsPanel() {
  const { data, loading, error, setError, reload: load } = useApiData<RequestsData>("/api/me/complaints");
  const { busyKey, isBusy, run } = useBusyAction();
  const [notice, setNotice] = useState<string | null>(null);

  const [category, setCategory] = useState("MAINTENANCE");
  const [priority, setPriority] = useState("MEDIUM");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const [preferredType, setPreferredType] = useState("SINGLE");
  const [rcReason, setRcReason] = useState("");

  const [checkoutDate, setCheckoutDate] = useState("");
  const [checkoutReason, setCheckoutReason] = useState("");

  const [visName, setVisName] = useState("");
  const [visRel, setVisRel] = useState("");
  const [visPhone, setVisPhone] = useState("");

  async function submitKind(
    payload: Record<string, unknown>,
    okMsg: string,
    actionKey = String(payload.kind),
  ) {
    const ok = await run(actionKey, async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/me/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Submission failed");
        return false;
      }
      setNotice(okMsg);
      await load();
      return true;
    });
    return Boolean(ok);
  }

  async function submitComplaint(e: FormEvent) {
    e.preventDefault();
    const ok = await submitKind(
      { kind: "COMPLAINT", data: { category, priority, subject, body } },
      "Private ticket submitted to management.",
    );
    if (ok) {
      setSubject("");
      setBody("");
    }
  }

  async function submitRoomChange(e: FormEvent) {
    e.preventDefault();
    const ok = await submitKind(
      { kind: "ROOM_CHANGE", preferredType, reason: rcReason },
      "Room change request submitted.",
    );
    if (ok) setRcReason("");
  }

  async function submitCheckout(e: FormEvent) {
    e.preventDefault();
    const ok = await submitKind(
      { kind: "CHECKOUT", requestedDate: checkoutDate, reason: checkoutReason },
      "Checkout notice submitted.",
    );
    if (ok) {
      setCheckoutDate("");
      setCheckoutReason("");
    }
  }

  async function submitVisitor(e: FormEvent) {
    e.preventDefault();
    const ok = await submitKind(
      { kind: "VISITOR", data: { name: visName, relationship: visRel, phone: visPhone } },
      "Visitor pass requested.",
    );
    if (ok) {
      setVisName("");
      setVisRel("");
      setVisPhone("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Complaints, Transfers & Visitors
          </h1>
          <p className="text-sm text-muted-foreground">
            Private maintenance/feedback tickets, room transfer requests, checkout notice, and
            visitor requests.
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
      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={submitComplaint}
          className="space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
        >
          <h2 className="font-heading text-base font-bold">Submit Private Complaint / Ticket</h2>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Category</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              >
                {["MAINTENANCE", "FOOD", "ROOM", "SECURITY", "BILLING", "OTHER"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Priority</Label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              >
                {["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <Label>Subject *</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} required className="mt-1" />
          </div>
          <div>
            <Label>Details *</Label>
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} required className="mt-1" />
          </div>
          <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
            {busyKey === "COMPLAINT" && <Loader2 className="size-4 animate-spin" />}
            {busyKey === "COMPLAINT" ? "Submitting..." : "Submit Ticket"}
          </Button>
        </form>

        <div className="space-y-4">
          <form
            onSubmit={submitRoomChange}
            className="space-y-2.5 rounded-2xl border bg-white p-5 shadow-xs"
          >
            <h2 className="font-heading text-base font-bold">Room Change Request</h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={preferredType}
                onChange={(e) => setPreferredType(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="SINGLE">Single</option>
                <option value="DOUBLE">Double</option>
                <option value="TRIPLE">Triple</option>
                <option value="QUAD">Quad</option>
              </select>
              <Input
                placeholder="Reason for transfer"
                value={rcReason}
                onChange={(e) => setRcReason(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
              {busyKey === "ROOM_CHANGE" && <Loader2 className="size-3.5 animate-spin" />}
              {busyKey === "ROOM_CHANGE" ? "Requesting..." : "Request Room Transfer"}
            </Button>
          </form>

          <form
            onSubmit={submitCheckout}
            className="space-y-2.5 rounded-2xl border bg-white p-5 shadow-xs"
          >
            <h2 className="font-heading text-base font-bold">Checkout Notice</h2>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                value={checkoutDate}
                onChange={(e) => setCheckoutDate(e.target.value)}
                required
                className="h-9 text-xs"
              />
              <Input
                placeholder="Reason (optional)"
                value={checkoutReason}
                onChange={(e) => setCheckoutReason(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
              {busyKey === "CHECKOUT" && <Loader2 className="size-3.5 animate-spin" />}
              {busyKey === "CHECKOUT" ? "Submitting..." : "Submit Checkout Notice"}
            </Button>
          </form>

          <form
            onSubmit={submitVisitor}
            className="space-y-2.5 rounded-2xl border bg-white p-5 shadow-xs"
          >
            <h2 className="font-heading text-base font-bold">Request Visitor Pass</h2>
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="Visitor name" value={visName} onChange={(e) => setVisName(e.target.value)} required className="h-9 text-xs" />
              <Input placeholder="Relationship" value={visRel} onChange={(e) => setVisRel(e.target.value)} required className="h-9 text-xs" />
              <Input placeholder="Phone" value={visPhone} onChange={(e) => setVisPhone(e.target.value)} className="h-9 text-xs" />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
              {busyKey === "VISITOR" && <Loader2 className="size-3.5 animate-spin" />}
              {busyKey === "VISITOR" ? "Requesting..." : "Request Visitor"}
            </Button>
          </form>
        </div>
      </div>

      {loading || !data ? (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading history...
        </div>
      ) : (
        <div className="rounded-2xl border bg-white p-5 shadow-xs">
          <h2 className="font-heading text-base font-bold">My Private Tickets</h2>
          <div className="mt-3 space-y-2.5">
            {data.complaints.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tickets submitted yet.</p>
            ) : (
              data.complaints.map((c) => (
                <div key={c.id} className="rounded-xl border px-4 py-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {c.subject} ({c.category})
                    </span>
                    <span className="text-[#B80B45]">{c.status}</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{c.body}</p>
                  {c.events.map((ev) => (
                    <p key={ev.id} className="mt-1 text-[11px] text-muted-foreground">
                      • <strong>{ev.actor.name}:</strong> {ev.message}
                    </p>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
