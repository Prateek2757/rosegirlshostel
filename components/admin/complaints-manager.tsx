"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type Complaint = {
  id: string;
  category: string;
  subject: string;
  body: string;
  priority: string;
  status: string;
  assignee: { id: string; name: string } | null;
  admission: {
    student: { legalName: string; phone: string | null };
    bedAllocations: { bed: { label: string; room: { roomNo: string } } }[];
  };
  events: { id: string; status: string; message: string | null; occurredAt: string; actor: { name: string } }[];
};

type StaffOption = { profile: { id: string; name: string }; title: string };

export function ComplaintsManager() {
  const { data, loading, error, setError, reload: load } = useApiData<{
    complaints: Complaint[];
    staffProfiles: StaffOption[];
  }>("/api/admin/complaints");
  const complaints = data?.complaints ?? [];
  const staff = data?.staffProfiles ?? [];
  const [replyNotes, setReplyNotes] = useState<Record<string, string>>({});
  const { busyKey, isBusy, run } = useBusyAction();

  async function updateTicket(key: string, payload: Record<string, unknown>) {
    await run(key, async () => {
      const res = await fetch("/api/admin/complaints", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json.error ?? "Failed to update ticket");
        return;
      }
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Complaints & Maintenance Tickets
          </h1>
          <p className="text-sm text-muted-foreground">
            Private resident tickets with staff assignment, priority routing, and resolution
            timeline.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading tickets...
        </div>
      ) : complaints.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
          No open complaints or maintenance tickets.
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => {
            const bed = c.admission.bedAllocations[0]?.bed;
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-bold">{c.subject}</h3>
                      <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a1640]">
                        {c.status}
                      </span>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium">
                        {c.category} · {c.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      From: {c.admission.student.legalName}{" "}
                      {bed ? `(Room ${bed.room.roomNo} / ${bed.label})` : ""}
                    </p>
                    <p className="mt-2 text-sm text-foreground">{c.body}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Ticket status"
                      disabled={isBusy}
                      value={c.status}
                      onChange={(e) =>
                        void updateTicket(`status-${c.id}`, {
                          complaintId: c.id,
                          status: e.target.value,
                        })
                      }
                      className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      {["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Assign staff"
                      disabled={isBusy}
                      value={c.assignee?.id ?? ""}
                      onChange={(e) =>
                        void updateTicket(`assign-${c.id}`, {
                          complaintId: c.id,
                          assignedTo: e.target.value || null,
                        })
                      }
                      className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {staff.map((st) => (
                        <option key={st.profile.id} value={st.profile.id}>
                          {st.profile.name} ({st.title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t pt-3">
                  <div className="max-h-24 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                    {c.events.map((ev) => (
                      <p key={ev.id}>
                        <strong className="text-foreground">{ev.actor.name}</strong> ({ev.status}):{" "}
                        {ev.message}
                      </p>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add resolution note..."
                      value={replyNotes[c.id] ?? ""}
                      onChange={(e) =>
                        setReplyNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => {
                        const msg = replyNotes[c.id]?.trim();
                        if (!msg) return;
                        setReplyNotes((prev) => ({ ...prev, [c.id]: "" }));
                        void updateTicket(`reply-${c.id}`, { complaintId: c.id, message: msg });
                      }}
                    >
                      {busyKey === `reply-${c.id}` ? "Posting..." : "Post Reply"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
