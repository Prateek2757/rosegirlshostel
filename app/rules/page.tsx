import { pageMetadata } from "@/lib/seo";
import { CheckCircle2 } from "lucide-react";
import { PageHero } from "@/components/shared/page-hero";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { CtaBanner } from "@/components/sections/cta-banner";
import { ruleGroups } from "@/lib/data/rules";

export const metadata = pageMetadata({
  title: "Student Hostel Rules & Stay Enquiries",
  description:
    "Review house rules and ask Rose Girls Hostel in Kathmandu about current entry timings, visitors, minimum stay and payment terms before booking.",
  path: "/rules",
});

export default function RulesPage() {
  return (
    <>
      <PageHero
        eyebrow="House rules"
        title="Clear rules, fair to everyone"
        description="Discuss current entry times, visitor arrangements, minimum stay and payment terms before booking your accommodation."
        breadcrumbs={[{ name: "Hostel Rules", href: "/rules" }]}
      />
      <section className="section-padding pt-4 md:pt-6">
        <div className="mx-auto max-w-5xl px-4 md:px-6">
          <Stagger className="grid gap-6 md:grid-cols-2">
            {ruleGroups.map((group) => (
              <StaggerItem key={group.title} className="h-full">
                <div className="h-full rounded-3xl border bg-card p-7 shadow-soft">
                  <h2 className="font-heading text-lg font-semibold text-primary dark:text-secondary-foreground">
                    {group.title}
                  </h2>
                  <ul className="mt-4 space-y-3">
                    {group.rules.map((rule) => (
                      <li key={rule} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
      <CtaBanner />
    </>
  );
}
