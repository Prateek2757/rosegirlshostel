import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { MasonryGallery } from "@/components/sections/masonry-gallery";
import { CtaBanner } from "@/components/sections/cta-banner";

export const metadata = pageMetadata({
  title: "Hostel Gallery & Room Photo Enquiries",
  description:
    "Explore the Rose Girls Hostel gallery and request current photos of the available room and bathroom before visiting Mid Baneshwor, Kathmandu.",
  path: "/gallery",
});

export default function GalleryPage() {
  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title="See every corner before you visit"
        description="Rooms, food, study spaces, washrooms and community life — browse by category or view everything."
        breadcrumbs={[{ name: "Gallery", href: "/gallery" }]}
      />
      <section className="section-padding pt-4 md:pt-6">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <MasonryGallery />
        </div>
      </section>
      <CtaBanner />
    </>
  );
}
