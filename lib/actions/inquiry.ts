"use server";

import { db, isDatabaseConfigured } from "@/src/lib/db/prisma";
import { recordAuditLog } from "@/src/lib/security/audit";
import { checkRateLimit, getClientIp } from "@/src/lib/security/rate-limit";
import { enquirySchema, mapRoomSlugToType } from "@/src/lib/validation/schemas";
import { EnquirySource, VisitStatus } from "@/src/generated/prisma/client";

export type InquiryState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** Field-level validation errors keyed by input name. */
  errors?: Record<string, string>;
};

async function getDefaultBranchId(): Promise<string> {
  const existing = await db.branch.findFirst({ where: { active: true } });
  if (existing) return existing.id;

  const created = await db.branch.upsert({
    where: { slug: "mid-baneshwor" },
    update: { active: true },
    create: {
      name: "Mid Baneshwor",
      slug: "mid-baneshwor",
      address: "Devkota Sadak, Mid Baneshwor, Kathmandu 44600, Nepal",
      timezone: "Asia/Kathmandu",
      active: true,
    },
  });
  return created.id;
}

/**
 * Validates and persists booking/contact inquiries to PostgreSQL (`hostel.enquiries`),
 * creating a lead activity log and an optional scheduled visit record.
 */
export async function submitInquiry(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const ip = await getClientIp();
  const limit = checkRateLimit(`enquiry:${ip}`, 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many requests. Please try again in ${limit.retryAfterSeconds} seconds.`,
    };
  }

  const get = (key: string) => (formData.get(key) as string | null)?.trim() ?? "";

  const raw = {
    name: get("name"),
    phone: get("phone"),
    email: get("email"),
    college: get("college"),
    occupation: get("occupation"),
    room: get("room"),
    moveInDate: get("moveInDate"),
    message: get("message"),
    intent: get("intent") === "visit" ? "visit" : "reserve",
    source: "WEBSITE" as const,
  };

  const parsed = enquirySchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !errors[key]) {
        errors[key] = issue.message;
      }
    }
    return { status: "error", errors, message: "Please fix the highlighted fields." };
  }

  const data = parsed.data;
  const roomType = mapRoomSlugToType(data.room);
  const moveIn = new Date(`${data.moveInDate}T00:00:00Z`);

  if (isDatabaseConfigured()) {
    try {
      const branchId = await getDefaultBranchId();
      const enquiry = await db.$transaction(async (tx) => {
        const created = await tx.enquiry.create({
          data: {
            branchId,
            name: data.name,
            phone: data.phone,
            email: data.email || null,
            college: data.college || null,
            occupation: data.occupation || null,
            roomType,
            moveIn,
            message: data.message || null,
            intent: data.intent,
            source: EnquirySource.WEBSITE,
            status: data.intent === "visit" ? "VISIT_BOOKED" : "NEW",
          },
        });

        await tx.leadActivity.create({
          data: {
            enquiryId: created.id,
            kind: "ENQUIRY_SUBMITTED",
            note: `Website ${data.intent} inquiry submitted for ${roomType} room.`,
          },
        });

        if (data.intent === "visit") {
          const startsAt = new Date(`${data.moveInDate}T10:00:00+05:45`);
          const endsAt = new Date(`${data.moveInDate}T11:00:00+05:45`);
          await tx.visit.create({
            data: {
              enquiryId: created.id,
              startsAt,
              endsAt,
              status: VisitStatus.SCHEDULED,
              notes: "Requested via website contact/booking form.",
            },
          });
        }

        return created;
      });

      await recordAuditLog({
        branchId: enquiry.branchId,
        action: "ENQUIRY_CREATED",
        entityType: "Enquiry",
        entityId: enquiry.id,
        metadata: { intent: data.intent, roomType, source: "WEBSITE" },
      });
    } catch (err) {
      console.error("[submitInquiry_db_error]", err);
      return {
        status: "error",
        message: "We could not save your inquiry right now. Please try again or WhatsApp us.",
      };
    }
  } else {
    console.log("[inquiry_preview_no_db]", {
      name: data.name,
      roomType,
      intent: data.intent,
    });
  }

  return {
    status: "success",
    message:
      data.intent === "visit"
        ? "Your visit request has been received! We'll call you within a few hours to confirm a time."
        : "Your reservation inquiry has been received! We'll confirm availability and call you shortly.",
  };
}
