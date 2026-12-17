import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { BookingSection } from "@/components/sections/booking-section";
import { rooms } from "@/lib/data/rooms";
import Link from "next/link";

export const metadata = pageMetadata({
  title: "Book a Hostel Visit in Mid Baneshwor",
  description:
    "Arrange a visit to Rose Girls Hostel in Mid Baneshwor, Kathmandu. Ask about available rooms, current monthly fees and your preferred move-in date.",
  path: "/book",
});

type Props = { searchParams: Promise<{ room?: string }> };

export default async function BookPage({ searchParams }: Props) {
  const { room } = await searchParams;
  const defaultRoom = rooms.some((r) => r.slug === room) ? room : undefined;

  return (
    <>
      <PageHero
        eyebrow="Booking"
        title="Book a hostel visit in Mid Baneshwor"
        description="Tell us your preferred viewing day, college and move-in date. Confirm an appointment on WhatsApp before travelling to Rose Girls Hostel on Devkota Sadak."
        breadcrumbs={[{ name: "Book a Room", href: "/book" }]}
      />
      <BookingSection defaultRoom={defaultRoom} />
      <div className="mx-auto max-w-3xl px-4 pb-12 text-center text-sm text-muted-foreground">
        Ready to apply? <Link href="/apply" className="font-semibold text-primary underline">Fill in the student admission form</Link> — no account needed.
      </div>
    </>
  );
}
