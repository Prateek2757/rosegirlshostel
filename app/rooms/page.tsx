import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { RoomCard } from "@/components/shared/room-card";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { CtaBanner } from "@/components/sections/cta-banner";
import { FaqSection } from "@/components/sections/faq-section";
import { rooms } from "@/lib/data/rooms";

export const metadata = pageMetadata({
  title: "Girls Hostel Rooms in Mid Baneshwor",
  description:
    "Explore room options at Rose Girls Hostel, Mid Baneshwor, Kathmandu. Confirm sharing, bathroom arrangements, monthly fees and current availability.",
  path: "/rooms",
});

export default function RoomsPage() {
  return (
    <>
      <PageHero
        eyebrow="Rooms & pricing"
        title="Girls hostel rooms in Mid Baneshwor"
        description="Explore monthly accommodation at Rose Girls Hostel, Kathmandu. Ask which room is currently available, how many people share it and what the fee includes."
        breadcrumbs={[{ name: "Rooms", href: "/rooms" }]}
      />
      <section className="section-padding pt-4 md:pt-6">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <Stagger className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {rooms.map((room) => (
              <StaggerItem key={room.slug} className="h-full">
                <RoomCard room={room} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
      <FaqSection />
      <CtaBanner />
    </>
  );
}
