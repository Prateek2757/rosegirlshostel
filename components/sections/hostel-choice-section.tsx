import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { site } from "@/lib/data/site";

const checks = [
  {
    title: "Compare the total monthly cost",
    text: "Ask for the fee per person, deposit, admission charge and any extra costs. Check what is included and get the deposit refund conditions in writing.",
    href: "/pricing",
    link: "Ask about monthly fees",
  },
  {
    title: "See the room you would move into",
    text: "Check the number of people sharing, storage, daylight and ventilation. Ask which bathroom serves the room and how many residents share it. Request current photos of the available room.",
    href: "/rooms",
    link: "Explore room options",
  },
  {
    title: "Discuss meals and daily routines",
    text: "Confirm which meals are included, serving times and arrangements for early classes. Discuss vegetarian food, allergies and other dietary needs before agreeing to stay.",
    href: "/faq",
    link: "Read common questions",
  },
  {
    title: "Check the journey to your campus",
    text: "Use your actual campus gate when checking a route. Walk the journey, note road crossings and check transport for your class schedule. A straight-line distance is not a walking time.",
    href: "/#location",
    link: "Find Rose in Mid Baneshwor",
  },
  {
    title: "Ask about study and entry arrangements",
    text: "Check the desk or study space, Wi-Fi, hot-water hours and power arrangements. Ask who is available at night, how visitors are handled and what happens if a class finishes late.",
    href: "/contact",
    link: "Discuss your requirements",
  },
  {
    title: "Visit with your parent or guardian",
    text: "Arrange a viewing before making a decision. See the room and common spaces, discuss house rules and minimum stay, and confirm the current written terms before making a payment.",
    href: "/book",
    link: "Arrange a hostel visit",
  },
];

export function HostelChoiceSection() {
  return (
    <section className="section-padding" aria-label="Choosing a girls hostel in Kathmandu">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <SectionHeading
          eyebrow="For students & parents"
          title="Looking for the best girls hostel in Kathmandu?"
          description="Choose a hostel that fits your budget, campus journey and daily routine. Use these six checks when comparing places to visit, including Rose Girls Hostel."
        />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {checks.map((item) => (
            <article key={item.title} className="flex flex-col rounded-2xl border bg-card p-6 shadow-soft">
              <Check className="mb-4 size-6 text-primary" aria-hidden="true" />
              <h3 className="font-heading text-lg font-semibold">{item.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">{item.text}</p>
              <Link href={item.href} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
                {item.link} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border bg-muted/40 p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
          <p lang="ne" className="max-w-2xl text-sm leading-7 text-muted-foreground">
            काठमाडौंमा गर्ल्स होस्टेल खोज्दै हुनुहुन्छ? Rose Girls Hostel को हालको
            मासिक शुल्क, धरौटी र खाली कोठाको फोटो WhatsApp मा सोध्नुहोस्। मिड
            बानेश्वर, देवकोटा सडकमा होस्टेल हेर्न आउने समय पनि मिलाउनुहोस्।
          </p>
          <Button asChild className="mt-5 shrink-0 rounded-full sm:mt-0">
            <a href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Namaste, Rose Girls Hostel ko monthly fee, deposit ra khali room ko photo pathaidinuhuncha? Yo hapta herna aauna milcha?")}`}>
              WhatsApp Rose
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
