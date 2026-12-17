import Link from "next/link";
import { BedDouble, ShieldCheck } from "lucide-react";
import { requireGuardianPage } from "@/src/lib/auth/guards";
import { site } from "@/lib/data/site";

export const dynamic = "force-dynamic";

export default async function GuardianDashboardPage() {
  const { links } = await requireGuardianPage();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold md:text-3xl">Guardian Overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Authorized view of your linked resident(s). Private complaints, personal documents, and
          gate tracking remain hidden by privacy policy.
        </p>
      </div>

      {links.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center shadow-xs">
          <h2 className="font-heading text-lg font-bold">No Active Student Links</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Ask your ward or hostel administration for a single-use Guardian Invitation link.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {links.map((link) => {
            const adm = link.student.admissions[0];
            const alloc = adm?.bedAllocations[0];
            return (
              <div
                key={link.id}
                className="rounded-2xl border border-[#f3c6d5]/80 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-heading text-lg font-bold">{link.student.legalName}</h2>
                    <p className="text-xs text-muted-foreground">
                      Relationship: {link.relationship} · Status: {link.student.status}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="size-3.5" /> Active Link
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-muted/50 p-3 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    <BedDouble className="size-4 text-[#B80B45]" />
                    {alloc
                      ? `Room ${alloc.bed.room.roomNo} · Bed ${alloc.bed.label} (${alloc.bed.room.floor.label})`
                      : "Room assignment pending"}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      link.billing ? "bg-[#FCEBF1] text-[#7a1640]" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    Billing: {link.billing ? "Authorized" : "Restricted"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      link.leave ? "bg-[#FCEBF1] text-[#7a1640]" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    Leave Updates: {link.leave ? "Authorized" : "Restricted"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      link.notices ? "bg-[#FCEBF1] text-[#7a1640]" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    Notices: {link.notices ? "Authorized" : "Restricted"}
                  </span>
                </div>

                <div className="mt-4 flex gap-3 border-t pt-3 text-xs font-semibold text-[#B80B45]">
                  {link.billing && (
                    <Link href="/guardian/fees" className="hover:underline">
                      View Invoices →
                    </Link>
                  )}
                  {link.leave && (
                    <Link href="/guardian/leave" className="hover:underline">
                      Leave Updates →
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl border bg-white p-5 text-sm shadow-xs">
        <p className="font-semibold">Need to speak with hostel management?</p>
        <p className="mt-1 text-muted-foreground">
          Office: {site.phone} · 24/7 Emergency: {site.emergencyPhone} · Email: {site.email}
        </p>
      </div>
    </div>
  );
}

