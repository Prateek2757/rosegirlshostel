"use client";

import { useState, type FormEvent } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type LeaveReq = {
  id: string;
  startAt: string;
  endAt: string;
  reason: string | null;
  status: string;
};

type AttLog = {
  id: string;
  direction: string;
  occurredAt: string;
  note: string | null;
};

export function StudentLeavePanel() {
  const { data, loading, error, setError, reload: load } = useApiData<{
    leaveRequests: LeaveReq[];
    attendanceLogs: AttLog[];
  }>("/api/me/leave");
  const leaves = data?.leaveRequests ?? [];
  const logs = data?.attendanceLogs ?? [];
  const { busyKey, isBusy, run } = useBusyAction();
  const [notice, setNotice] = useState<string | null>(null);

  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [reason, setReason] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await run("submit-leave", async () => {
      setError(null);
      setNotice(null);
      const res = await fetch("/api/me/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt, endAt, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not submit leave request");
        return;
      }
      setNotice("Leave request submitted for warden review.");
      setStartAt("");
      setEndAt("");
      setReason("");
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">Leave & Gate Attendance</h1>
          <p className="text-sm text-muted-foreground">
            Request overnight or home leave and review your own entry/exit history.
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
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
        >
          <h2 className="font-heading text-base font-bold">Request Leave</h2>
          <div>
            <Label htmlFor="lv-start">Departure Date & Time *</Label>
            <Input
              id="lv-start"
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lv-end">Return Date & Time *</Label>
            <Input
              id="lv-end"
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="lv-reason">Reason *</Label>
            <Textarea
              id="lv-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Visiting family / college trip..."
              required
              className="mt-1"
            />
          </div>
          <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
            {busyKey === "submit-leave" && <Loader2 className="size-4 animate-spin" />}
            {busyKey === "submit-leave" ? "Submitting..." : "Submit Leave Request"}
          </Button>
        </form>

        <div className="space-y-4">
          <div className="rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Leave Decisions</h2>
            {loading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading...
              </div>
            ) : leaves.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No leave requests yet.</p>
            ) : (
              <div className="mt-3 space-y-2 text-xs">
                {leaves.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-xl border px-3 py-2">
                    <div>
                      <p className="font-semibold">
                        {l.startAt.slice(0, 10)} → {l.endAt.slice(0, 10)}
                      </p>
                      <p className="text-muted-foreground">{l.reason}</p>
                    </div>
                    <span className="rounded-full bg-[#FCEBF1] px-2.5 py-0.5 font-semibold text-[#7a1640]">
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">My Entry / Exit History</h2>
            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto text-xs">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">No gate logs recorded yet.</p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="flex justify-between rounded border px-2.5 py-1.5">
                    <span className="font-semibold">{log.direction}</span>
                    <span className="text-muted-foreground">
                      {new Date(log.occurredAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
