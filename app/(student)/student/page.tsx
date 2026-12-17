import Link from "next/link";
import { BedDouble, Bell, CreditCard, ShieldAlert } from "lucide-react";
import { requireStudentPage } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { site } from "@/lib/data/site";
import { InvoiceStatus } from "@/src/generated/prisma/client";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const { student, activeAdmission } = await requireStudentPage();
  const alloc = activeAdmission?.bedAllocations[0];

  const [invoices, announcements] = await Promise.all([
    activeAdmission
      ? db.invoice.findMany({
          where: {
            admissionId: activeAdmission.id,
            status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
          },
          select: { totalAmount: true, paidAmount: true },
        })
      : Promise.resolve([]),
    db.announcement.findMany({
      where: {
        branchId: student.branchId,
        publishedAt: { not: null },
        audience: { in: ["ALL", "STUDENTS"] },
      },
      orderBy: { publishedAt: "desc" },
      take: 4,
    }),
  ]);

  const dueCents = invoices.reduce(
    (acc, inv) =>
      acc +
      Math.max(
        0,
        Math.round(Number(inv.totalAmount) * 100) - Math.round(Number(inv.paidAmount) * 100),
      ),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold md:text-3xl">
            Welcome, {student.legalName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your hostel room, fee summary, leave status, and notices.
          </p>
        </div>
        <a
          href={`tel:${site.emergencyPhone}`}
          className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          <ShieldAlert className="size-4" /> 24/7 Emergency: {site.emergencyPhone}
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Assigned Room & Bed
            </p>
            <BedDouble className="size-4.5 text-[#B80B45]" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold">
            {alloc
              ? `Room ${alloc.bed.room.roomNo} · Bed ${alloc.bed.label}`
              : "Pending Bed Allocation"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {alloc
              ? `${alloc.bed.room.floor.label} · ${alloc.bed.room.type}`
              : `Admission Status: ${activeAdmission?.status ?? "N/A"}`}
          </p>
        </div>

        <Link
          href="/student/fees"
          className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs hover:border-[#B80B45]/40"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Outstanding Balance
            </p>
            <CreditCard className="size-4.5 text-[#B80B45]" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold text-[#B80B45]">
            NPR {(dueCents / 100).toLocaleString("en-NP")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Monthly Agreed Rate: NPR {activeAdmission?.agreedFee.toString() ?? "0.00"}
          </p>
        </Link>

        <Link
          href="/student/notices"
          className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs hover:border-[#B80B45]/40"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Announcements
            </p>
            <Bell className="size-4.5 text-[#B80B45]" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold">{announcements.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">Recent hostel notices & weekly menu</p>
        </Link>
      </div>

      <div className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs">
        <h2 className="font-heading text-base font-bold">Recent Announcements</h2>
        <div className="mt-3 space-y-2.5">
          {announcements.length === 0 ? (
            <p className="text-sm text-muted-foreground">No announcements published yet.</p>
          ) : (
            announcements.map((a) => (
              <div key={a.id} className="rounded-xl border px-4 py-3">
                <p className="font-semibold text-foreground">{a.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

