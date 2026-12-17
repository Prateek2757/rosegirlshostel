import { NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { RoomStatus, RoomType } from "@/src/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      summary: [],
    });
  }

  try {
    const now = new Date();
    const beds = await db.bed.findMany({
      where: {
        enabled: true,
        room: { status: RoomStatus.ACTIVE },
      },
      select: {
        id: true,
        room: { select: { type: true } },
        bedAllocations: {
          where: { endAt: null },
          select: { id: true },
        },
        bookings: {
          where: {
            status: { in: ["HELD", "CONFIRMED"] },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { id: true },
        },
        bedBlocks: {
          where: {
            status: "ACTIVE",
            startAt: { lte: now },
            endAt: { gt: now },
          },
          select: { id: true },
        },
      },
    });

    const stats = new Map<
      RoomType,
      { roomType: RoomType; operationalBeds: number; occupiedBeds: number; availableBeds: number }
    >();

    for (const bed of beds) {
      const rt = bed.room.type;
      const entry = stats.get(rt) ?? {
        roomType: rt,
        operationalBeds: 0,
        occupiedBeds: 0,
        availableBeds: 0,
      };
      entry.operationalBeds += 1;
      const isOccupied = bed.bedAllocations.length > 0;
      const isBlockedOrHeld = bed.bookings.length > 0 || bed.bedBlocks.length > 0;
      if (isOccupied) {
        entry.occupiedBeds += 1;
      } else if (!isBlockedOrHeld) {
        entry.availableBeds += 1;
      }
      stats.set(rt, entry);
    }

    return NextResponse.json({
      configured: true,
      summary: Array.from(stats.values()),
    });
  } catch (err) {
    console.error("[rooms_availability_error]", err);
    return NextResponse.json(
      { error: "Unable to load aggregate room availability." },
      { status: 500 },
    );
  }
}

