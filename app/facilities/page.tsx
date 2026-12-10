import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { FeaturesSection } from "@/components/sections/features-section";
import { AmenitiesSection } from "@/components/sections/amenities-section";
import { WhyChooseUs } from "@/components/sections/why-choose-us";
import { CtaBanner } from "@/components/sections/cta-banner";

export const metadata = pageMetadata({
  title: "Hostel Facilities & Student Enquiries",
  description:
    "Discuss bathrooms, study space, Wi-Fi, hot water, meals and entry arrangements at Rose Girls Hostel in Kathmandu before choosing your room.",
  path: "/facilities",
});

export default function FacilitiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Facilities"
        title="Built around safety, comfort and study"
        description="Every facility — from biometric entry to the midnight study hall — exists to make your stay safe, healthy and productive."
        breadcrumbs={[{ name: "Facilities", href: "/facilities" }]}
      />
      <FeaturesSection />
      <AmenitiesSection />
      <WhyChooseUs />
      <CtaBanner />
    </>
  );
}
