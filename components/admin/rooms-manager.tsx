"use client";

import { useState, type FormEvent } from "react";
import { BedDouble, Loader2, Lock, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiData } from "@/src/lib/hooks/use-api-data";
import { useBusyAction } from "@/src/lib/hooks/use-busy-action";

type Bed = {
  id: string;
  label: string;
  enabled: boolean;
  bedAllocations: {
    id: string;
    admissionId: string;
    admission: { student: { legalName: string; phone: string | null } };
  }[];
  bookings: { id: string; expiresAt: string | null; status: string }[];
  bedBlocks: { id: string; reason: string; endAt: string }[];
};

type Room = {
  id: string;
  roomNo: string;
  type: string;
  capacity: number;
  attachedBath: boolean;
  balcony: boolean;
  beds: Bed[];
};

type Floor = {
  id: string;
  label: string;
  level: number;
  rooms: Room[];
};

export function RoomsManager() {
  const { data, loading, error, setError, reload: load } = useApiData<{ floors: Floor[] }>("/api/admin/rooms");
  const floors = data?.floors ?? [];
  const [showAddRoom, setShowAddRoom] = useState(false);
  const { busyKey, isBusy, run } = useBusyAction();

  const [floorId, setFloorId] = useState("");
  const [roomNo, setRoomNo] = useState("");
  const [type, setType] = useState("DOUBLE");
  const [capacity, setCapacity] = useState("2");
  const [attachedBath, setAttachedBath] = useState(false);
  const [balcony, setBalcony] = useState(false);

  const resolvedFloorId = floorId || floors[0]?.id || "";

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    await run("create-room", async () => {
      setError(null);
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_ROOM",
          floorId: resolvedFloorId,
          roomNo,
          type,
          capacity: Number(capacity),
          attachedBath,
          balcony,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create room");
        return;
      }
      setRoomNo("");
      setShowAddRoom(false);
      await load();
    });
  }

  async function holdBed(bedId: string) {
    await run(`hold-${bedId}`, async () => {
      const startDate = new Date().toISOString().slice(0, 10);
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "HOLD_BED", bedId, startDate, holdHours: 48 }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Cannot hold bed");
      await load();
    });
  }

  async function blockBed(bedId: string) {
    const reason = window.prompt("Maintenance block reason:");
    if (!reason) return;
    await run(`block-${bedId}`, async () => {
      const startAt = new Date().toISOString();
      const endAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "BLOCK_BED", bedId, startAt, endAt, reason }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error ?? "Cannot block bed");
      await load();
    });
  }

  async function patchResource(kind: "RELEASE_BLOCK" | "CANCEL_BOOKING", id: string) {
    await run(`patch-${id}`, async () => {
      await fetch("/api/admin/rooms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id }),
      });
      await load();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">Rooms & Bed Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Manage floors, room types, live bed occupancy, 48h reservation holds, and maintenance
            blocks.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={loading || isBusy} onClick={() => void load()}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setShowAddRoom((v) => !v)}
            className="bg-[#B80B45] text-white hover:bg-[#990838]"
          >
            <Plus className="size-4" /> Add Room
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {showAddRoom && (
        <form
          onSubmit={handleCreateRoom}
          className="grid gap-4 rounded-2xl border border-[#f3c6d5] bg-white p-5 shadow-xs sm:grid-cols-3"
        >
          <div>
            <Label>Floor</Label>
            <select
              value={resolvedFloorId}
              onChange={(e) => setFloorId(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Room Number *</Label>
            <Input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} required className="mt-1" />
          </div>
          <div>
            <Label>Room Type</Label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="SINGLE">Single</option>
              <option value="DOUBLE">Double</option>
              <option value="TRIPLE">Triple</option>
              <option value="QUAD">Quad</option>
            </select>
          </div>
          <div>
            <Label>Bed Capacity</Label>
            <Input
              type="number"
              min={1}
              max={8}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
              className="mt-1"
            />
          </div>
          <div className="flex items-center gap-4 pt-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={attachedBath}
                onChange={(e) => setAttachedBath(e.target.checked)}
              />
              Attached Bath
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={balcony}
                onChange={(e) => setBalcony(e.target.checked)}
              />
              Balcony
            </label>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={isBusy} className="bg-[#B80B45] text-white hover:bg-[#990838]">
              {busyKey === "create-room" && <Loader2 className="size-4 animate-spin" />}
              {busyKey === "create-room" ? "Creating..." : "Create Room & Beds"}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading inventory...
        </div>
      ) : (
        <div className="space-y-6">
          {floors.map((floor) => (
            <div key={floor.id} className="space-y-3">
              <h2 className="font-heading text-lg font-bold text-[#7a1640]">{floor.label}</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {floor.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-heading text-base font-bold">Room {room.roomNo}</p>
                        <p className="text-xs text-muted-foreground">
                          {room.type} · {room.capacity} beds
                          {room.attachedBath ? " · Attached Bath" : ""}
                          {room.balcony ? " · Balcony" : ""}
                        </p>
                      </div>
                      <BedDouble className="size-5 text-[#B80B45]" />
                    </div>

                    <div className="mt-3 space-y-2">
                      {room.beds.map((bed) => {
                        const alloc = bed.bedAllocations[0];
                        const hold = bed.bookings[0];
                        const block = bed.bedBlocks[0];
                        const statusLabel = alloc
                          ? `Occupied (${alloc.admission.student.legalName})`
                          : block
                            ? `Blocked: ${block.reason}`
                            : hold
                              ? "Held (48h)"
                              : "Available";

                        return (
                          <div
                            key={bed.id}
                            className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold">{bed.label}</p>
                              <p
                                className={
                                  alloc
                                    ? "text-emerald-700"
                                    : block
                                      ? "text-amber-700"
                                      : hold
                                        ? "text-indigo-700"
                                        : "text-muted-foreground"
                                }
                              >
                                {statusLabel}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              {!alloc && !hold && !block && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void holdBed(bed.id)}
                                    className="rounded border px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-50"
                                    title="Hold bed"
                                  >
                                    <Lock className="inline size-3" />{" "}
                                    {busyKey === `hold-${bed.id}` ? "..." : "Hold"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void blockBed(bed.id)}
                                    className="rounded border px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-50"
                                    title="Maintenance block"
                                  >
                                    <ShieldAlert className="inline size-3" />{" "}
                                    {busyKey === `block-${bed.id}` ? "..." : "Block"}
                                  </button>
                                </>
                              )}
                              {hold && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void patchResource("CANCEL_BOOKING", hold.id)}
                                  className="rounded border px-2 py-1 text-[11px] text-destructive disabled:opacity-50"
                                >
                                  {busyKey === `patch-${hold.id}` ? "..." : "Release Hold"}
                                </button>
                              )}
                              {block && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void patchResource("RELEASE_BLOCK", block.id)}
                                  className="rounded border px-2 py-1 text-[11px] text-emerald-700 disabled:opacity-50"
                                >
                                  {busyKey === `patch-${block.id}` ? "..." : "Unblock"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
