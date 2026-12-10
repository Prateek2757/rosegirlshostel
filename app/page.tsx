import { Hero } from "@/components/sections/hero";
import { FeaturesSection } from "@/components/sections/features-section";
import { RoomsSection } from "@/components/sections/rooms-section";
import { HostelChoiceSection } from "@/components/sections/hostel-choice-section";
import { GalleryPreview } from "@/components/sections/gallery-preview";
import { LocationSection } from "@/components/sections/location-section";
import { FaqSection } from "@/components/sections/faq-section";
import { BookingSection } from "@/components/sections/booking-section";
import { WebsiteJsonLd } from "@/components/shared/json-ld";

export default function HomePage() {
  return (
    <>
      <WebsiteJsonLd />
      <Hero />
      <FeaturesSection limit={10} />
      <LocationSection />

      <RoomsSection />
      <HostelChoiceSection />
      <GalleryPreview />
      <FaqSection />
      <BookingSection />
    </>
  );
}
