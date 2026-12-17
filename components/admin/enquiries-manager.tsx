"use client";

import { useState, type FormEvent } from "react";
import { CalendarPlus, Loader2, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type LeadActivity = {
  id: string;
  kind: string;
  note: string;
  occurredAt: string;
  actor: { name: string } | null;
};

type Visit = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
};

type Enquiry = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  college: string | null;
  roomType: string | null;
  moveIn: string | null;
  source: string;
  status: string;
  nextFollowup: string | null;
  message: string | null;
  createdAt: string;
  owner: { name: string } | null;
  leadActivities: LeadActivity[];
  visits: Visit[];
};

const LEAD_STATUSES = [
  "ALL",
  "NEW",
  "CONTACTED",
  "VISIT_BOOKED",
  "VISITED",
  "RESERVED",
  "CONVERTED",
  "WAITLIST",
  "LOST",
];

export function EnquiriesManager() {
  const { data, loading, error, setError, reload: load } = useApiData<{
    enquiries: Enquiry[];
  }>("/api/admin/enquiries");
  const enquiries = data?.enquiries ?? [];
  const [filter, setFilter] = useState("ALL");
  const [showAdd, setShowAdd] = useState(false);
  const { busyKey, isBusy, run } = useBusyAction();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [college, setCollege] = useState("");
  const [room, setRoom] = useState("twin-sharing");
  const [source, setSource] = useState("WALK_IN");
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [visitDates, setVisitDates] = useState<Record<string, string>>({});

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await run("create-lead", async () => {
      setError(null);
      const res = await fetch("/api/admin/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, college, room, source }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not add enquiry");
        return;
      }
      setName("");
      setPhone("");
      setEmail("");
      setCollege("");
      setShowAdd(false);
      await load();
    });
  }

  async function patchEnquiry(key: string, payload: Record<string, unknown>) {
    await run(key, async () => {
      setError(null);
      const res = await fetch("/api/admin/enquiries", {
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

  const visible =
    filter === "ALL" ? enquiries : enquiries.filter((e) => e.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">Enquiries & Visits CRM</h1>
          <p className="text-sm text-muted-foreground">
            Track leads from website, WhatsApp, calls, and walk-ins through scheduled visits and
            conversion.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setShowAdd((v) => !v)}
            className="bg-[#B80B45] text-white hover:bg-[#990838]"
          >
            <Plus className="size-4" /> Add Lead
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-2xl border border-[#f3c6d5] bg-white p-5 shadow-xs sm:grid-cols-3"
        >
          <div>
            <Label htmlFor="lead-name">Full Name *</Label>
            <Input
              id="lead-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lead-phone">Phone *</Label>
            <Input
              id="lead-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lead-email">Email</Label>
            <Input
              id="lead-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lead-college">College / Workplace</Label>
            <Input
              id="lead-college"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lead-room">Preferred Room</Label>
            <select
              id="lead-room"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="single-room">Single</option>
              <option value="twin-sharing">Double (Twin)</option>
              <option value="triple-sharing">Triple</option>
              <option value="four-sharing">Quad</option>
            </select>
          </div>
          <div>
            <Label htmlFor="lead-source">Source</Label>
            <select
              id="lead-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="WALK_IN">Walk-in</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="CALL">Phone Call</option>
              <option value="REFERRAL">College Referral</option>
              <option value="CAMPAIGN">Campaign</option>
              <option value="WEBSITE">Website</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
              {busyKey === "create-lead" && <Loader2 className="size-4 animate-spin" />}
              {busyKey === "create-lead" ? "Saving..." : "Save Lead"}
            </Button>
          </div>
        </form>
      )}

      {/* Stage filter pills */}
      <div className="flex flex-wrap gap-2">
        {LEAD_STATUSES.map((st) => {
          const count =
            st === "ALL" ? enquiries.length : enquiries.filter((e) => e.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === st
                  ? "bg-[#B80B45] text-white"
                  : "border bg-white text-muted-foreground hover:bg-[#FCEBF1]"
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading leads...
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
          No enquiries in this stage yet.
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((e) => (
            <div
              key={e.id}
              className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-base font-bold">{e.name}</h3>
                    <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a1640]">
                      {e.status}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium">
                      {e.source}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {e.phone} {e.email ? `· ${e.email}` : ""}{" "}
                    {e.college ? `· ${e.college}` : ""} · Room:{" "}
                    <strong>{e.roomType ?? "UNDECIDED"}</strong>
                  </p>
                  {e.message && (
                    <p className="mt-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-foreground">
                      {e.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Update lead status"
                    disabled={isBusy}
                    value={e.status}
                    onChange={(ev) =>
                      void patchEnquiry(`status-${e.id}`, {
                        enquiryId: e.id,
                        status: ev.target.value,
                      })
                    }
                    className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-medium"
                  >
                    {LEAD_STATUSES.filter((s) => s !== "ALL").map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Visits + Follow-up */}
              <div className="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Visits ({e.visits.length})
                  </p>
                  {e.visits.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs"
                    >
                      <span>
                        {new Date(v.startsAt).toLocaleString()} · <strong>{v.status}</strong>
                      </span>
                      <div className="flex gap-1">
                        {["COMPLETED", "NO_SHOW", "CANCELLED"].map((vs) => (
                          <button
                            key={vs}
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void patchEnquiry(`visit-${v.id}-${vs}`, {
                                enquiryId: e.id,
                                visitId: v.id,
                                visitStatus: vs,
                              })
                            }
                            className="rounded border px-1.5 py-0.5 text-[10px] hover:bg-muted disabled:opacity-50"
                          >
                            {busyKey === `visit-${v.id}-${vs}` ? "..." : vs}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input
                      type="datetime-local"
                      value={visitDates[e.id] ?? ""}
                      onChange={(ev) =>
                        setVisitDates((prev) => ({ ...prev, [e.id]: ev.target.value }))
                      }
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        const dt = visitDates[e.id];
                        if (!dt) return;
                        void patchEnquiry(`book-visit-${e.id}`, {
                          enquiryId: e.id,
                          scheduleVisitAt: dt,
                        });
                      }}
                    >
                      {busyKey === `book-visit-${e.id}` ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <CalendarPlus className="size-3.5" />
                      )}{" "}
                      {busyKey === `book-visit-${e.id}` ? "Booking..." : "Book Visit"}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Activity Notes
                  </p>
                  <div className="max-h-24 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                    {e.leadActivities.map((act) => (
                      <p key={act.id}>
                        <strong className="text-foreground">{act.kind}:</strong> {act.note}
                      </p>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add follow-up note..."
                      value={noteInputs[e.id] ?? ""}
                      onChange={(ev) =>
                        setNoteInputs((prev) => ({ ...prev, [e.id]: ev.target.value }))
                      }
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        const note = noteInputs[e.id]?.trim();
                        if (!note) return;
                        setNoteInputs((prev) => ({ ...prev, [e.id]: "" }));
                        void patchEnquiry(`note-${e.id}`, { enquiryId: e.id, note });
                      }}
                    >
                      {busyKey === `note-${e.id}` ? "Saving..." : "Add Note"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
