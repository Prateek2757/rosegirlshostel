"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { CheckCircle2, Loader2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { site } from "@/lib/data/site";

type FieldProps = ComponentProps<typeof Input> & {
  name: string;
  label: string;
  error?: string;
};

function Field({ name, label, error, required, ...props }: FieldProps) {
  return (
    <div>
      <Label htmlFor={`application-${name}`}>{label}{required ? " *" : " (optional)"}</Label>
      <Input
        {...props}
        id={`application-${name}`}
        name={name}
        required={required}
        className="mt-2"
        aria-invalid={!!error}
        aria-describedby={error ? `application-${name}-error` : undefined}
      />
      {error && <p id={`application-${name}-error`} className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function StudentApplicationForm() {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submitting = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (message || success) feedback.current?.focus();
  }, [message, success]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setMessage("");
    setErrors({});
    const data = new FormData(event.currentTarget);
    const payload = { ...Object.fromEntries(data), acceptPolicy: data.get("acceptPolicy") === "on" };
    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        setErrors(result.errors ?? {});
        setMessage(result.error ?? "We could not submit your application. Please try again.");
        return;
      }
      setSuccess(true);
    } catch {
      setMessage("We could not confirm your submission. Please check your connection and contact the hostel before trying again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  if (success) {
    return (
      <div ref={feedback} tabIndex={-1} role="status" className="rounded-3xl border bg-card p-8 text-center shadow-soft md:p-12">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
        <h2 className="heading-section mt-5">Application received</h2>
        <p className="mt-3 text-muted-foreground">Thank you! Our team will contact you on the phone number you provided to discuss your application, room availability and fees.</p>
        <p className="mt-3 text-sm text-muted-foreground">Your admission and room allocation will be confirmed by the hostel after review.</p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={pending} className="space-y-8 rounded-3xl border bg-card p-6 shadow-soft md:p-8">
      <div>
        <h2 className="heading-card">Student admission form</h2>
        <p className="mt-2 text-sm text-muted-foreground">Fields marked * are required. You can apply without an email address or account.</p>
      </div>

      {message && (
        <div ref={feedback} tabIndex={-1} role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {message}
        </div>
      )}

      <fieldset disabled={pending} className="space-y-5">
        <legend className="heading-compact mb-4">1. Student details</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="legalName" label="Full name" autoComplete="name" maxLength={120} required error={errors.legalName} />
          <Field name="phone" label="Phone number" type="tel" autoComplete="tel" placeholder="98XXXXXXXX" maxLength={25} required error={errors.phone} />
          <Field name="dob" label="Date of birth (AD)" type="date" autoComplete="bday" error={errors.dob} />
          <Field name="address" label="Permanent address" autoComplete="street-address" maxLength={300} required error={errors.address} />
          <Field name="institution" label="College / Institution" autoComplete="organization" maxLength={150} required error={errors.institution} />
          <Field name="course" label="Course / Programme" maxLength={120} error={errors.course} />
          <Field name="year" label="Year / Semester" maxLength={40} error={errors.year} />
        </div>
      </fieldset>

      <fieldset disabled={pending} className="space-y-5 border-t pt-6">
        <legend className="heading-compact mb-4 pr-3">2. Stay preferences</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="application-preferredRoom">Preferred room *</Label>
            <select id="application-preferredRoom" name="preferredRoom" defaultValue="UNDECIDED" required
              aria-invalid={!!errors.preferredRoom} aria-describedby={errors.preferredRoom ? "application-preferredRoom-error" : undefined}
              className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="UNDECIDED">Help me choose</option>
              <option value="SINGLE">Single room</option>
              <option value="DOUBLE">Twin sharing</option>
              <option value="TRIPLE">Triple sharing</option>
              <option value="QUAD">Four sharing</option>
            </select>
            {errors.preferredRoom && <p id="application-preferredRoom-error" className="mt-1.5 text-sm text-destructive">{errors.preferredRoom}</p>}
          </div>
          <Field name="joiningDate" label="Preferred joining date (AD)" type="date" required error={errors.joiningDate} />
        </div>
        <Field name="dietary" label="Dietary preferences / Food allergies" maxLength={120} error={errors.dietary} />
        <div>
          <Label htmlFor="application-emergencyNotes">Health or support needs (optional)</Label>
          <Textarea id="application-emergencyNotes" name="emergencyNotes" maxLength={300} rows={3}
            placeholder="Share anything you would like the hostel team to know."
            className="mt-2" aria-invalid={!!errors.emergencyNotes}
            aria-describedby={errors.emergencyNotes ? "application-emergencyNotes-error" : undefined} />
          {errors.emergencyNotes && <p id="application-emergencyNotes-error" className="mt-1.5 text-sm text-destructive">{errors.emergencyNotes}</p>}
        </div>
      </fieldset>

      <fieldset disabled={pending} className="space-y-5 border-t pt-6">
        <legend className="heading-compact mb-4 pr-3">3. Parent / Guardian / Emergency contact</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="emergencyName" label="Contact full name" autoComplete="off" maxLength={120} required error={errors.emergencyName} />
          <Field name="emergencyRelationship" label="Relationship to student" placeholder="e.g. Mother, Father, Guardian" maxLength={60} required error={errors.emergencyRelationship} />
          <Field name="emergencyPhone" label="Contact phone number" type="tel" autoComplete="off" maxLength={25} required error={errors.emergencyPhone} />
        </div>
      </fieldset>

      <div className="space-y-4 border-t pt-6">
        <div>
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input name="acceptPolicy" type="checkbox" required disabled={pending}
              className="mt-1 size-4 shrink-0 accent-primary" aria-invalid={!!errors.acceptPolicy}
              aria-describedby={errors.acceptPolicy ? "application-acceptPolicy-error" : undefined} />
            <span>I confirm that these details are accurate and agree to the <Link href="/rules" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">hostel rules</Link> and <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">privacy policy</Link>. *</span>
          </label>
          {errors.acceptPolicy && <p id="application-acceptPolicy-error" className="mt-1.5 text-sm text-destructive">{errors.acceptPolicy}</p>}
        </div>
        <p className="text-sm text-muted-foreground">Submitting this form starts your application. Our team will confirm the room and fees with you.</p>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {pending ? "Submitting application..." : "Submit application"}
        </Button>
        <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
          Need help? <a href={`tel:${site.mobile}`} className="inline-flex items-center gap-1 font-medium text-primary"><Phone className="size-3.5" aria-hidden="true" />Call us</a>
          <span aria-hidden="true">·</span>
          <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary">WhatsApp</a>
        </p>
      </div>
    </form>
  );
}
