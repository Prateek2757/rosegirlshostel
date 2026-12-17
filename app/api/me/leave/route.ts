import { NextResponse } from "next/server";
import { apiErrorResponse, requireApiStudent } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { leaveRequestSchema } from "@/src/lib/validation/schemas";

export async function GET() {
  try {
    const { activeAdmission } = await requireApiStudent();
    if (!activeAdmission) {
      return NextResponse.json({ leaveRequests: [], attendanceLogs: [] });
    }

    const [leaveRequests, attendanceLogs] = await Promise.all([
      db.leaveRequest.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { createdAt: "desc" },
      }),
      db.attendanceLog.findMany({
        where: { admissionId: activeAdmission.id },
        orderBy: { occurredAt: "desc" },
        take: 40,
      }),
    ]);

    return NextResponse.json({ leaveRequests, attendanceLogs });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const { identity, activeAdmission } = await requireApiStudent();
    if (!activeAdmission) {
      return NextResponse.json({ error: "No active hostel admission found." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = leaveRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid leave dates." },
        { status: 400 },
      );
    }

    const leave = await db.leaveRequest.create({
      data: {
        admissionId: activeAdmission.id,
        startAt: new Date(parsed.data.startAt),
        endAt: new Date(parsed.data.endAt),
        reason: parsed.data.reason,
      },
    });

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: "LEAVE_REQUEST_SUBMITTED",
      entityType: "LeaveRequest",
      entityId: leave.id,
    });

    return NextResponse.json({ leave }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

