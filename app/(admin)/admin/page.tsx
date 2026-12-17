import Link from "next/link";
import {
  BedDouble,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  MessageSquareWarning,
  Users,
} from "lucide-react";
import { requireAdminPage } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import {
  AdmissionStatus,
  BedBlockStatus,
  BookingStatus,
  ComplaintStatus,
  InvoiceStatus,
  RoomStatus,
  VisitStatus,
} from "@/src/generated/prisma/client";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const identity = await requireAdminPage();
  const branchId = identity.activeBranchId;
  const now = new Date();

  const [
    beds,
    pendingAdmissions,
    upcomingVisits,
    overdueInvoices,
    openComplaints,
    recentEnquiries,
    recentLogs,
  ] = await Promise.all([
    db.bed.findMany({
      where: { room: { floor: { branchId } } },
      include: {
        room: true,
        bedAllocations: { where: { endAt: null }, select: { id: true } },
        bookings: {
          where: {
            status: { in: [BookingStatus.HELD, BookingStatus.CONFIRMED] },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { id: true },
        },
        bedBlocks: {
          where: { status: BedBlockStatus.ACTIVE, endAt: { gt: now } },
          select: { id: true },
        },
      },
    }),
    db.admission.count({
      where: { branchId, status: { in: [AdmissionStatus.SUBMITTED, AdmissionStatus.REVIEW] } },
    }),
    db.visit.count({
      where: {
        enquiry: { branchId },
        status: VisitStatus.SCHEDULED,
        startsAt: { gte: now },
      },
    }),
    db.invoice.findMany({
      where: {
        admission: { branchId },
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
        dueDate: { lt: now },
      },
      select: { totalAmount: true, paidAmount: true },
    }),
    db.complaint.count({
      where: {
        admission: { branchId },
        status: { in: [ComplaintStatus.OPEN, ComplaintStatus.IN_PROGRESS] },
      },
    }),
    db.enquiry.findMany({
      where: { branchId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, name: true, phone: true, roomType: true, status: true, createdAt: true },
    }),
    db.auditLog.findMany({
      where: { branchId },
      orderBy: { occurredAt: "desc" },
      take: 6,
      include: { actor: { select: { name: true } } },
    }),
  ]);

  const operationalBeds = beds.filter((b) => b.enabled && b.room.status === RoomStatus.ACTIVE);
  const occupiedCount = operationalBeds.filter((b) => b.bedAllocations.length > 0).length;
  const blockedCount = operationalBeds.filter(
    (b) => b.bedAllocations.length === 0 && b.bedBlocks.length > 0,
  ).length;
  const reservedCount = operationalBeds.filter(
    (b) => b.bedAllocations.length === 0 && b.bedBlocks.length === 0 && b.bookings.length > 0,
  ).length;
  const availableCount = Math.max(
    0,
    operationalBeds.length - occupiedCount - blockedCount - reservedCount,
  );
  const occupancyPct =
    operationalBeds.length > 0 ? Math.round((occupiedCount / operationalBeds.length) * 100) : 0;

  const overdueCents = overdueInvoices.reduce(
    (acc, inv) =>
      acc + Math.max(0, Math.round(Number(inv.totalAmount) * 100) - Math.round(Number(inv.paidAmount) * 100)),
    0,
  );

  const cards = [
    {
      label: "Bed Occupancy",
      value: `${occupiedCount} / ${operationalBeds.length}`,
      sub: `${occupancyPct}% occupied · ${availableCount} available · ${reservedCount} held · ${blockedCount} blocked`,
      icon: BedDouble,
      href: "/admin/rooms",
    },
    {
      label: "Pending Admissions",
      value: String(pendingAdmissions),
      sub: "Applications awaiting review & bed allocation",
      icon: ClipboardCheck,
      href: "/admin/admissions",
    },
    {
      label: "Overdue Fees",
      value: `NPR ${(overdueCents / 100).toLocaleString("en-NP")}`,
      sub: `${overdueInvoices.length} overdue invoice(s)`,
      icon: CreditCard,
      href: "/admin/billing",
    },
    {
      label: "Upcoming Visits",
      value: String(upcomingVisits),
      sub: "Scheduled campus tours",
      icon: CalendarClock,
      href: "/admin/enquiries",
    },
    {
      label: "Open Tickets",
      value: String(openComplaints),
      sub: "Complaints & maintenance requests",
      icon: MessageSquareWarning,
      href: "/admin/complaints",
    },
    {
      label: "Physical Capacity",
      value: String(beds.length),
      sub: `${beds.length - operationalBeds.length} inactive/disabled bed(s)`,
      icon: Users,
      href: "/admin/rooms",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground md:text-3xl">
            Hostel Operations Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live occupancy, admissions pipeline, receivables, and resident activity for{" "}
            {identity.activeBranchName}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/enquiries"
            className="rounded-xl border border-[#f3c6d5] bg-white px-4 py-2 text-sm font-semibold text-[#7a1640] hover:bg-[#FCEBF1]"
          >
            New Lead / Visit
          </Link>
          <Link
            href="/admin/admissions"
            className="rounded-xl border border-[#f3c6d5] bg-white px-4 py-2 text-sm font-semibold text-[#7a1640] hover:bg-[#FCEBF1]"
          >
            Review Admissions
          </Link>
          <Link
            href="/admin/residents?add=1"
            className="rounded-xl bg-[#B80B45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#990838]"
          >
            + Add Student & Parent
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="group rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs transition-all hover:border-[#B80B45]/40 hover:shadow-soft dark:border-white/10 dark:bg-card"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {c.label}
              </p>
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#FCEBF1] text-[#B80B45] dark:bg-secondary dark:text-secondary-foreground">
                <c.icon className="size-4.5" />
              </span>
            </div>
            <p className="mt-3 font-heading text-2xl font-bold text-foreground">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-card">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold">Recent Enquiries</h2>
            <Link href="/admin/enquiries" className="text-xs font-semibold text-[#B80B45] hover:underline">
              View CRM
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {recentEnquiries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No enquiries recorded yet.</p>
            ) : (
              recentEnquiries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-foreground">{e.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.phone} · {e.roomType ?? "UNDECIDED"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#FCEBF1] px-2.5 py-1 text-[11px] font-semibold text-[#7a1640]">
                    {e.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-card">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold">Recent Audit Trail</h2>
            <Link href="/admin/settings" className="text-xs font-semibold text-[#B80B45] hover:underline">
              Full log
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {recentLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{log.action}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {log.entityType} · {log.actor?.name ?? "Public / System"}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {log.occurredAt.toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

