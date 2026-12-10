import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { FoodSection } from "@/components/sections/food-section";
import { CtaBanner } from "@/components/sections/cta-banner";

export const metadata = pageMetadata({
  title: "Meals & Weekly Menu",
  description:
    "Ask Rose Girls Hostel in Mid Baneshwor about current meal inclusions, serving times, the weekly menu and dietary requirements before booking.",
  path: "/food",
});

export default function FoodPage() {
  return (
    <>
      <PageHero
        eyebrow="Food"
        title="Fresh, healthy and cooked with care"
        description="Our in-house kitchen serves three balanced meals daily — dal bhat done right, momo Fridays, and vegetarian options at every meal."
        breadcrumbs={[{ name: "Food", href: "/food" }]}
      />
      <FoodSection full />
      <CtaBanner />
    </>
  );
}
