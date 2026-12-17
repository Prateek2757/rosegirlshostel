import { requireGuardianPage } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";
import { site } from "@/lib/data/site";

export const dynamic = "force-dynamic";

export default async function GuardianNoticesPage() {
  const { identity, links } = await requireGuardianPage();
  const hasNoticeAccess = links.some((l) => l.notices);
  const branchId = links[0]?.student.branchId ?? identity.activeBranchId;

  const [menus, announcements] = hasNoticeAccess
    ? await Promise.all([
        db.mealMenu.findMany({
          where: { branchId, published: true },
          orderBy: [{ mealDate: "desc" }, { mealType: "asc" }],
          take: 20,
        }),
        db.announcement.findMany({
          where: {
            branchId,
            publishedAt: { not: null },
            audience: { in: ["ALL", "GUARDIANS"] },
          },
          orderBy: { publishedAt: "desc" },
          take: 15,
        }),
      ])
    : [[], []];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold md:text-3xl">
          Hostel Menu, Notices & Contact
        </h1>
        <p className="text-sm text-muted-foreground">
          General hostel information, meal plans, and direct management contact.
        </p>
      </div>

      {!hasNoticeAccess ? (
        <div className="rounded-2xl border bg-white p-6 text-sm text-muted-foreground">
          Notice updates are currently disabled on your guardian link.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Weekly Meal Menu</h2>
            <div className="mt-3 space-y-2 text-sm">
              {menus.length === 0 ? (
                <p className="text-muted-foreground">No meal menus published yet.</p>
              ) : (
                menus.map((m) => (
                  <div key={m.id} className="rounded-xl border px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-[#B80B45]">
                      {m.mealDate.toISOString().slice(0, 10)} · {m.mealType}
                    </p>
                    <p className="mt-0.5">{m.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-xs">
            <h2 className="font-heading text-base font-bold">Announcements</h2>
            <div className="mt-3 space-y-2.5">
              {announcements.length === 0 ? (
                <p className="text-sm text-muted-foreground">No announcements published yet.</p>
              ) : (
                announcements.map((a) => (
                  <div key={a.id} className="rounded-xl border px-4 py-3">
                    <p className="font-semibold">{a.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{a.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border bg-white p-5 text-sm shadow-xs">
        <p className="font-semibold">Rose Girls Hostel Management Contact</p>
        <p className="mt-1 text-muted-foreground">
          Address: {site.address.full} · Office: {site.phone} · Emergency: {site.emergencyPhone}
        </p>
      </div>
    </div>
  );
}

