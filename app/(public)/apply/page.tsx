import { PageHero } from "@/components/shared/page-hero";
import { StudentApplicationForm } from "@/components/sections/student-application-form";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Student Admission Form",
  description: "Apply to Rose Girls Hostel in Mid Baneshwor, Kathmandu. Fill in the student admission form online without creating an account.",
  path: "/apply",
});

export default function ApplyPage() {
  return (
    <>
      <PageHero
        eyebrow="Student admissions"
        title="Apply to Rose Girls Hostel"
        description="Fill in your details and our team will contact you about availability and fees. No login or account needed."
        breadcrumbs={[{ name: "Student Admission Form", href: "/apply" }]}
      />
      <section className="section-padding">
        <div className="mx-auto max-w-3xl px-4 md:px-6">
          <StudentApplicationForm />
        </div>
      </section>
    </>
  );
}
