import { requireGuardianPage } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function GuardianLeavePage() {
  const { links } = await requireGuardianPage();
  const authorizedLinks = links.filter((l) => l.leave);

  if (authorizedLinks.length === 0) {
    return (
      <div className="rounded-2xl border bg-white p-8 text-center shadow-xs">
        <h1 className="font-heading text-xl font-bold">Leave Updates Not Authorized</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Leave updates have not been authorized on your guardian link.
        </p>
      </div>
    );
  }

  const admissionIds = authorizedLinks
    .flatMap((l) => l.student.admissions)
    .map((a) => a.id);

  const leaves =
    admissionIds.length > 0
      ? await db.leaveRequest.findMany({
          where: { admissionId: { in: admissionIds } },
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            admission: { include: { student: { select: { legalName: true } } } },
          },
        })
      : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold md:text-3xl">Authorized Leave Updates</h1>
        <p className="text-sm text-muted-foreground">
          Leave request decisions for your explicitly authorized resident(s).
        </p>
      </div>

      <div className="space-y-3">
        {leaves.length === 0 ? (
          <div className="rounded-2xl border bg-white p-8 text-center text-sm text-muted-foreground">
            No leave requests found.
          </div>
        ) : (
          leaves.map((lv) => (
            <div
              key={lv.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xs"
            >
              <div>
                <p className="font-semibold">{lv.admission.student.legalName}</p>
                <p className="text-xs text-muted-foreground">
                  {lv.startAt.toISOString().slice(0, 10)} → {lv.endAt.toISOString().slice(0, 10)}
                </p>
              </div>
              <span className="rounded-full bg-[#FCEBF1] px-3 py-1 text-xs font-semibold text-[#7a1640]">
                {lv.status}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

