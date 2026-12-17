import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  apiErrorResponse,
  AuthError,
  requireApiIdentity,
} from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  GuardianLinkStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/src/generated/prisma/client";

async function resolveAuthorizedAdmissionIds(profileId: string): Promise<{
  admissionIds: string[];
  branchId: string | null;
}> {
  const student = await db.student.findUnique({
    where: { profileId },
    include: { admissions: { select: { id: true, branchId: true } } },
  });
  if (student) {
    return {
      admissionIds: student.admissions.map((a) => a.id),
      branchId: student.branchId,
    };
  }

  const guardian = await db.guardian.findUnique({
    where: { profileId },
    include: {
      studentGuardians: {
        where: {
          status: GuardianLinkStatus.ACTIVE,
          revokedAt: null,
          billing: true,
        },
        include: {
          student: {
            include: { admissions: { select: { id: true, branchId: true } } },
          },
        },
      },
    },
  });

  if (guardian) {
    const ids: string[] = [];
    let branchId: string | null = null;
    for (const link of guardian.studentGuardians) {
      branchId = branchId ?? link.student.branchId;
      for (const adm of link.student.admissions) {
        ids.push(adm.id);
      }
    }
    return { admissionIds: ids, branchId };
  }

  throw new AuthError(403, "No authorized student or billing-enabled guardian account.");
}

export async function GET() {
  try {
    const identity = await requireApiIdentity();
    const { admissionIds } = await resolveAuthorizedAdmissionIds(identity.profileId);

    if (admissionIds.length === 0) {
      return NextResponse.json({ invoices: [], payments: [] });
    }

    const invoices = await db.invoice.findMany({
      where: { admissionId: { in: admissionIds } },
      orderBy: { periodStart: "desc" },
      include: {
        items: true,
        admission: {
          include: { student: { select: { legalName: true } } },
        },
        paymentAllocations: {
          include: {
            payment: {
              include: { receipt: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ invoices });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const manualProofSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  method: z.enum(["BANK_TRANSFER", "QR"]),
  providerRef: z.string().trim().min(3).max(120),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const identity = await requireApiIdentity();
    const { admissionIds, branchId } = await resolveAuthorizedAdmissionIds(identity.profileId);
    const body = await request.json();
    const parsed = manualProofSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment proof submission." }, { status: 400 });
    }

    const d = parsed.data;
    const invoice = await db.invoice.findFirst({
      where: { id: d.invoiceId, admissionId: { in: admissionIds } },
      include: { admission: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found or unauthorized." }, { status: 404 });
    }

    const payment = await db.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          branchId: branchId ?? invoice.admission.branchId,
          payerId: identity.profileId,
          amount: d.amount.toFixed(2),
          method: d.method as PaymentMethod,
          status: PaymentStatus.PENDING,
          providerRef: d.providerRef,
          notes: d.notes || "Submitted via portal; awaiting admin verification.",
          idempotencyKey: `PORTAL-${randomUUID()}`,
        },
      });

      await tx.paymentAllocation.create({
        data: {
          paymentId: created.id,
          invoiceId: invoice.id,
          amount: d.amount.toFixed(2),
        },
      });
      return created;
    });

    await recordAuditLog({
      branchId: invoice.admission.branchId,
      actorId: identity.profileId,
      action: "MANUAL_PAYMENT_PROOF_SUBMITTED",
      entityType: "Payment",
      entityId: payment.id,
      metadata: { invoiceId: invoice.id, method: d.method },
    });

    return NextResponse.json({ payment, status: "PENDING" }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

