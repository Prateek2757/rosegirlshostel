import { requireStudentPage } from "@/src/lib/auth/guards";
import { db } from "@/src/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function StudentNoticesPage() {
  const { student } = await requireStudentPage();

  const [menus, announcements] = await Promise.all([
    db.mealMenu.findMany({
      where: { branchId: student.branchId, published: true },
      orderBy: [{ mealDate: "desc" }, { mealType: "asc" }],
      take: 28,
    }),
    db.announcement.findMany({
      where: {
        branchId: student.branchId,
        publishedAt: { not: null },
        audience: { in: ["ALL", "STUDENTS"] },
      },
      orderBy: { publishedAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold md:text-3xl">Weekly Menu & Notices</h1>
        <p className="text-sm text-muted-foreground">
          Published hostel meal plan and official announcements.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-white p-5 shadow-xs">
          <h2 className="font-heading text-base font-bold">Meal Menu</h2>
          <div className="mt-3 space-y-2 text-sm">
            {menus.length === 0 ? (
              <p className="text-muted-foreground">No published meals yet.</p>
            ) : (
              menus.map((m) => (
                <div key={m.id} className="rounded-xl border px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-[#B80B45]">
                    {m.mealDate.toISOString().slice(0, 10)} · {m.mealType}
                  </p>
                  <p className="mt-0.5 text-sm">{m.description}</p>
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
    </div>
  );
}

