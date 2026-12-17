import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, requireApiAdmin } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import {
  AdmissionStatus,
  DepositKind,
  ExpenseCategory,
  ExpenseStatus,
  InvoiceItemKind,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
  RoleCode,
} from "@/src/generated/prisma/client";

const BILLING_ROLES = [RoleCode.OWNER, RoleCode.MANAGER, RoleCode.ACCOUNTANT];

function toCents(val: string | number | { toString(): string }): number {
  return Math.round(Number(val.toString()) * 100);
}

function centsToDecimalString(cents: number): string {
  return (cents / 100).toFixed(2);
}

export async function GET() {
  try {
    const identity = await requireApiAdmin(BILLING_ROLES, "billing.manage");
    const branchId = identity.activeBranchId;

    const [invoices, payments, deposits, refunds, expenses, activeAdmissions] =
      await Promise.all([
        db.invoice.findMany({
          where: { admission: { branchId } },
          orderBy: { createdAt: "desc" },
          take: 80,
          include: {
            items: true,
            admission: {
              include: { student: { select: { id: true, legalName: true, phone: true } } },
            },
          },
        }),
        db.payment.findMany({
          where: { branchId },
          orderBy: { createdAt: "desc" },
          take: 80,
          include: {
            receipt: true,
            allocations: { include: { invoice: { select: { invoiceNo: true } } } },
          },
        }),
        db.depositEntry.findMany({
          where: { admission: { branchId } },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            admission: { include: { student: { select: { legalName: true } } } },
          },
        }),
        db.refund.findMany({
          where: { admission: { branchId } },
          orderBy: { createdAt: "desc" },
          take: 40,
          include: {
            admission: { include: { student: { select: { legalName: true } } } },
          },
        }),
        db.expense.findMany({
          where: { branchId },
          orderBy: { expenseDate: "desc" },
          take: 60,
        }),
        db.admission.findMany({
          where: { branchId, status: { in: [AdmissionStatus.ACTIVE, AdmissionStatus.APPROVED] } },
          include: { student: { select: { id: true, legalName: true } } },
        }),
      ]);

    const totalBilledCents = invoices
      .filter((i) => i.status !== InvoiceStatus.VOID)
      .reduce((acc, i) => acc + toCents(i.totalAmount), 0);
    const totalCollectedCents = payments
      .filter((p) => p.status === PaymentStatus.VERIFIED)
      .reduce((acc, p) => acc + toCents(p.amount), 0);
    const totalExpenseCents = expenses
      .filter((e) => e.status !== ExpenseStatus.VOID)
      .reduce((acc, e) => acc + toCents(e.amount), 0);

    return NextResponse.json({
      summary: {
        totalBilled: centsToDecimalString(totalBilledCents),
        totalCollected: centsToDecimalString(totalCollectedCents),
        totalExpenses: centsToDecimalString(totalExpenseCents),
        outstanding: centsToDecimalString(Math.max(0, totalBilledCents - totalCollectedCents)),
      },
      invoices,
      payments,
      deposits,
      refunds,
      expenses,
      activeAdmissions,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const billingPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("GENERATE_MONTHLY_INVOICES"),
    periodStart: z.string().min(4),
    periodEnd: z.string().min(4),
    dueDate: z.string().min(4),
  }),
  z.object({
    action: z.literal("CREATE_INVOICE"),
    admissionId: z.string().uuid(),
    periodStart: z.string().min(4),
    periodEnd: z.string().min(4),
    dueDate: z.string().min(4),
    items: z
      .array(
        z.object({
          kind: z.nativeEnum(InvoiceItemKind),
          description: z.string().trim().min(2).max(160),
          amount: z.coerce.number(),
        }),
      )
      .min(1),
  }),
  z.object({
    action: z.literal("RECORD_PAYMENT"),
    invoiceId: z.string().uuid().optional(),
    amount: z.coerce.number().positive(),
    method: z.nativeEnum(PaymentMethod),
    providerRef: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(300).optional(),
    verifyNow: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("RECORD_DEPOSIT"),
    admissionId: z.string().uuid(),
    kind: z.nativeEnum(DepositKind),
    amount: z.coerce.number().positive(),
    reason: z.string().trim().min(2).max(200),
  }),
  z.object({
    action: z.literal("RECORD_REFUND"),
    admissionId: z.string().uuid(),
    amount: z.coerce.number().positive(),
    reason: z.string().trim().min(2).max(240),
  }),
  z.object({
    action: z.literal("RECORD_EXPENSE"),
    category: z.nativeEnum(ExpenseCategory),
    vendor: z.string().trim().max(120).optional(),
    description: z.string().trim().max(240).optional(),
    amount: z.coerce.number().positive(),
    expenseDate: z.string().min(4),
  }),
]);

export async function POST(request: Request) {
  try {
    const identity = await requireApiAdmin(BILLING_ROLES, "billing.manage");
    const body = await request.json();
    const parsed = billingPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid billing request.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const branchId = identity.activeBranchId;

    if (d.action === "GENERATE_MONTHLY_INVOICES") {
      const periodStart = new Date(`${d.periodStart}T00:00:00Z`);
      const periodEnd = new Date(`${d.periodEnd}T00:00:00Z`);
      const dueDate = new Date(`${d.dueDate}T00:00:00Z`);

      const admissions = await db.admission.findMany({
        where: { branchId, status: { in: [AdmissionStatus.ACTIVE, AdmissionStatus.APPROVED] } },
      });

      let createdCount = 0;
      const prefix = d.periodStart.slice(0, 7).replace("-", "");
      for (const adm of admissions) {
        const exists = await db.invoice.findUnique({
          where: {
            admissionId_periodStart_periodEnd: {
              admissionId: adm.id,
              periodStart,
              periodEnd,
            },
          },
        });
        if (exists) continue;

        const invoiceNo = `INV-${prefix}-${randomUUID().slice(0, 6).toUpperCase()}`;
        await db.invoice.create({
          data: {
            admissionId: adm.id,
            periodStart,
            periodEnd,
            dueDate,
            invoiceNo,
            status: InvoiceStatus.ISSUED,
            currency: "NPR",
            totalAmount: adm.agreedFee,
            paidAmount: "0.00",
            items: {
              create: {
                kind: InvoiceItemKind.BASE_FEE,
                description: `Monthly Hostel Fee (${d.periodStart} to ${d.periodEnd})`,
                amount: adm.agreedFee,
              },
            },
          },
        });
        createdCount += 1;
      }

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "MONTHLY_INVOICES_GENERATED",
        entityType: "InvoiceBatch",
        entityId: prefix,
        metadata: { createdCount },
      });

      return NextResponse.json({ createdCount });
    }

    if (d.action === "CREATE_INVOICE") {
      const totalCents = d.items.reduce((acc, item) => {
        const c = toCents(item.amount);
        return item.kind === InvoiceItemKind.DISCOUNT || item.kind === InvoiceItemKind.CREDIT
          ? acc - Math.abs(c)
          : acc + Math.abs(c);
      }, 0);
      const finalCents = Math.max(0, totalCents);
      const invoiceNo = `INV-${new Date().toISOString().slice(0, 7).replace("-", "")}-${randomUUID().slice(0, 6).toUpperCase()}`;

      const invoice = await db.invoice.create({
        data: {
          admissionId: d.admissionId,
          periodStart: new Date(`${d.periodStart}T00:00:00Z`),
          periodEnd: new Date(`${d.periodEnd}T00:00:00Z`),
          dueDate: new Date(`${d.dueDate}T00:00:00Z`),
          invoiceNo,
          status: InvoiceStatus.ISSUED,
          currency: "NPR",
          totalAmount: centsToDecimalString(finalCents),
          paidAmount: "0.00",
          items: {
            create: d.items.map((item) => ({
              kind: item.kind,
              description: item.description,
              amount:
                item.kind === InvoiceItemKind.DISCOUNT || item.kind === InvoiceItemKind.CREDIT
                  ? (-Math.abs(item.amount)).toFixed(2)
                  : Math.abs(item.amount).toFixed(2),
            })),
          },
        },
      });
      return NextResponse.json({ invoice }, { status: 201 });
    }

    if (d.action === "RECORD_PAYMENT") {
      const paymentCents = toCents(d.amount);
      const idempotencyKey = `ADM-${randomUUID()}`;

      const payment = await db.$transaction(async (tx) => {
        const created = await tx.payment.create({
          data: {
            branchId,
            payerId: identity.profileId,
            amount: centsToDecimalString(paymentCents),
            method: d.method,
            status: d.verifyNow ? PaymentStatus.VERIFIED : PaymentStatus.PENDING,
            providerRef: d.providerRef || null,
            notes: d.notes || null,
            idempotencyKey,
            verifiedBy: d.verifyNow ? identity.profileId : null,
            verifiedAt: d.verifyNow ? new Date() : null,
          },
        });

        if (d.invoiceId) {
          const invRows = await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM hostel.invoices WHERE id = ${d.invoiceId}::uuid FOR UPDATE
          `;
          if (invRows.length === 0) throw new Error("INVOICE_NOT_FOUND");
          const inv = await tx.invoice.findUniqueOrThrow({ where: { id: d.invoiceId } });
          const remainingCents = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
          const allocCents = Math.min(paymentCents, remainingCents);

          if (allocCents > 0) {
            await tx.paymentAllocation.create({
              data: {
                paymentId: created.id,
                invoiceId: inv.id,
                amount: centsToDecimalString(allocCents),
              },
            });

            if (d.verifyNow) {
              const newPaidCents = toCents(inv.paidAmount) + allocCents;
              const newStatus =
                newPaidCents >= toCents(inv.totalAmount)
                  ? InvoiceStatus.PAID
                  : InvoiceStatus.PARTIAL;
              await tx.invoice.update({
                where: { id: inv.id },
                data: {
                  paidAmount: centsToDecimalString(newPaidCents),
                  status: newStatus,
                },
              });
            }
          }
        }

        if (d.verifyNow) {
          const receiptNo = `RCP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 5).toUpperCase()}`;
          await tx.receipt.create({
            data: {
              paymentId: created.id,
              receiptNo,
            },
          });
        }

        return created;
      });

      await recordAuditLog({
        branchId,
        actorId: identity.profileId,
        action: "PAYMENT_RECORDED",
        entityType: "Payment",
        entityId: payment.id,
        metadata: { method: d.method, verified: d.verifyNow },
      });

      return NextResponse.json({ payment }, { status: 201 });
    }

    if (d.action === "RECORD_DEPOSIT") {
      const entry = await db.depositEntry.create({
        data: {
          admissionId: d.admissionId,
          kind: d.kind,
          amount: d.amount.toFixed(2),
          reason: d.reason,
        },
      });
      return NextResponse.json({ entry }, { status: 201 });
    }

    if (d.action === "RECORD_REFUND") {
      const refund = await db.refund.create({
        data: {
          admissionId: d.admissionId,
          amount: d.amount.toFixed(2),
          reason: d.reason,
          status: RefundStatus.APPROVED,
          approvedBy: identity.profileId,
        },
      });
      return NextResponse.json({ refund }, { status: 201 });
    }

    // RECORD_EXPENSE
    const expense = await db.expense.create({
      data: {
        branchId,
        category: d.category,
        vendor: d.vendor || null,
        description: d.description || null,
        amount: d.amount.toFixed(2),
        expenseDate: new Date(`${d.expenseDate}T00:00:00Z`),
        status: ExpenseStatus.APPROVED,
        approvedBy: identity.profileId,
      },
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

const patchBillingSchema = z.object({
  action: z.enum(["VERIFY_PAYMENT", "VOID_INVOICE"]),
  id: z.string().uuid(),
});

export async function PATCH(request: Request) {
  try {
    const identity = await requireApiAdmin(BILLING_ROLES, "billing.manage");
    const body = await request.json();
    const parsed = patchBillingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid billing update." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "VERIFY_PAYMENT") {
      await db.$transaction(async (tx) => {
        const payment = await tx.payment.findFirst({
          where: { id: d.id, branchId: identity.activeBranchId },
          include: { allocations: true, receipt: true },
        });
        if (!payment) throw new Error("PAYMENT_NOT_FOUND");
        if (payment.status === PaymentStatus.VERIFIED) return;

        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.VERIFIED,
            verifiedBy: identity.profileId,
            verifiedAt: new Date(),
          },
        });

        for (const alloc of payment.allocations) {
          const inv = await tx.invoice.findUniqueOrThrow({ where: { id: alloc.invoiceId } });
          const newPaidCents = toCents(inv.paidAmount) + toCents(alloc.amount);
          await tx.invoice.update({
            where: { id: inv.id },
            data: {
              paidAmount: centsToDecimalString(newPaidCents),
              status:
                newPaidCents >= toCents(inv.totalAmount)
                  ? InvoiceStatus.PAID
                  : InvoiceStatus.PARTIAL,
            },
          });
        }

        if (!payment.receipt) {
          const receiptNo = `RCP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 5).toUpperCase()}`;
          await tx.receipt.create({
            data: { paymentId: payment.id, receiptNo },
          });
        }
      });
    } else if (d.action === "VOID_INVOICE") {
      await db.invoice.update({
        where: { id: d.id },
        data: { status: InvoiceStatus.VOID },
      });
    }

    await recordAuditLog({
      branchId: identity.activeBranchId,
      actorId: identity.profileId,
      action: d.action,
      entityType: "Billing",
      entityId: d.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

