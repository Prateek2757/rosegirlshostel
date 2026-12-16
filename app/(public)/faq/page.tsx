import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { FaqSection } from "@/components/sections/faq-section";
import { CtaBanner } from "@/components/sections/cta-banner";

export const metadata = pageMetadata({
  title: "Girls Hostel Fees, Meals & Visit FAQs",
  description:
    "Questions about choosing a girls hostel in Kathmandu? Read about monthly fee enquiries, meals, campus routes and visits to Rose Girls Hostel.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <>
      <PageHero
        eyebrow="FAQ"
        title="Questions about girls hostel accommodation in Kathmandu"
        description="Find Rose in Mid Baneshwor and prepare your questions about fees, meals, room sharing and a visit with your family."
        breadcrumbs={[{ name: "FAQ", href: "/faq" }]}
      />
      <FaqSection />
      <CtaBanner />
    </>
  );
}
