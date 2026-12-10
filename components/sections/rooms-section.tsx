import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/section-heading";
import { RoomCard } from "@/components/shared/room-card";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { rooms } from "@/lib/data/rooms";
import { site } from "@/lib/data/site";

export function RoomsSection({ showAllLink = true }: { showAllLink?: boolean }) {
  return (
    <section id="rooms-and-fees" className="section-padding bg-muted/50 dark:bg-card/30" aria-label="Rooms and monthly fees">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <SectionHeading
          eyebrow="Rooms & pricing"
          title="Rooms & monthly hostel fees in Kathmandu"
          description="Compare room options, then ask for the current fee per person, deposit, meal inclusions and availability before arranging your visit."
        />
        <p className="mx-auto mb-8 max-w-2xl text-center text-sm leading-7 text-muted-foreground">
          Monthly fees and available rooms need confirmation. {" "}
          <a className="font-medium text-primary underline underline-offset-4" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hello, please send a breakdown of the monthly fee per person, deposit, admission charge, included meals and any extra costs.")}`}>
            Get the current fee breakdown on WhatsApp
          </a>.
        </p>
        <Stagger className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {rooms.map((room) => (
            <StaggerItem key={room.slug} className="h-full">
              <RoomCard room={room} />
            </StaggerItem>
          ))}
        </Stagger>
        {showAllLink && (
          <div className="mt-12 text-center">
            <Button asChild variant="outline" size="lg" className="rounded-full">
              <Link href="/rooms">
                Compare all rooms <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
