import { z } from "zod";
import { RoomType } from "@/src/generated/prisma/client";

/** Normalizes Nepal or international phone numbers into E.164 format (+977 default). */
export function normalizeNepalPhone(raw: string): string {
  const trimmed = raw.trim().replace(/[\s()-]/g, "");
  if (trimmed.startsWith("+")) {
    return trimmed;
  }
  if (trimmed.startsWith("977") && trimmed.length >= 12) {
    return `+${trimmed}`;
  }
  if (trimmed.startsWith("0") && trimmed.length === 11) {
    return `+977${trimmed.slice(1)}`;
  }
  if (/^(98|97|96)\d{8}$/.test(trimmed)) {
    return `+977${trimmed}`;
  }
  return trimmed;
}

export function mapRoomSlugToType(slug?: string | null): RoomType {
  switch (slug?.toLowerCase()) {
    case "single":
    case "single-room":
      return RoomType.SINGLE;
    case "double":
    case "twin":
    case "twin-sharing":
      return RoomType.DOUBLE;
    case "triple":
    case "triple-sharing":
      return RoomType.TRIPLE;
    case "quad":
    case "four-sharing":
      return RoomType.QUAD;
    default:
      return RoomType.UNDECIDED;
  }
}

export function isNotPastDate(dateStr: string): boolean {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed >= today;
}

export const enquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your full name (at least 2 characters).")
    .max(120, "Name must be 120 characters or fewer."),
  phone: z
    .string()
    .trim()
    .transform(normalizeNepalPhone)
    .refine(
      (val) => /^\+\d{8,15}$/.test(val) || /^[+\d][\d\s-]{6,}$/.test(val),
      "Please enter a valid phone number.",
    ),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .optional()
    .or(z.literal("")),
  college: z.string().trim().max(150).optional().or(z.literal("")),
  occupation: z.string().trim().max(80).optional().or(z.literal("")),
  room: z.string().trim().min(1, "Please choose a room type."),
  moveInDate: z
    .string()
    .trim()
    .min(1, "Please pick a move-in date.")
    .refine(isNotPastDate, "Move-in date cannot be in the past."),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  intent: z.enum(["visit", "reserve"]).default("reserve"),
  source: z
    .enum(["WEBSITE", "WHATSAPP", "CALL", "WALK_IN", "REFERRAL", "CAMPAIGN"])
    .default("WEBSITE"),
});

function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

function todayInNepal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());
}

export const applicationSchema = z.object({
  legalName: z.string().trim().min(2, "Please enter your full name.").max(120),
  phone: z.string().trim().transform(normalizeNepalPhone).refine(
    (v) => /^\+\d{8,15}$/.test(v), "Please enter a valid phone number.",
  ),
  dob: z.string().trim().refine(
    (v) => v === "" || (isCalendarDate(v) && v <= todayInNepal()),
    "Please enter a valid date of birth in the past.",
  ).optional(),
  address: z.string().trim().min(5, "Please enter your permanent address.").max(300),
  institution: z.string().trim().min(2, "Please enter your college or institution.").max(150),
  course: z.string().trim().max(120).optional().or(z.literal("")),
  year: z.string().trim().max(40).optional().or(z.literal("")),
  preferredRoom: z.enum(["SINGLE", "DOUBLE", "TRIPLE", "QUAD", "UNDECIDED"]),
  joiningDate: z.string().trim().refine(
    (v) => isCalendarDate(v) && v >= todayInNepal(),
    "Please choose today or a future joining date.",
  ),
  dietary: z.string().trim().max(120).optional().or(z.literal("")),
  emergencyNotes: z.string().trim().max(300).optional().or(z.literal("")),
  emergencyName: z.string().trim().min(2, "Please enter an emergency contact name.").max(120),
  emergencyRelationship: z.string().trim().min(2, "Please enter their relationship to you.").max(60),
  emergencyPhone: z
    .string()
    .trim()
    .transform(normalizeNepalPhone)
    .refine((v) => /^\+\d{8,15}$/.test(v), "Please enter a valid emergency phone number."),
  acceptPolicy: z.literal(true, {
    error: "You must accept the hostel rules and privacy policy.",
  }),
});

export const leaveRequestSchema = z
  .object({
    startAt: z.string().min(1),
    endAt: z.string().min(1),
    reason: z.string().trim().min(3).max(500),
  })
  .refine((d) => new Date(d.endAt) > new Date(d.startAt), {
    message: "Return date/time must be after departure date/time.",
    path: ["endAt"],
  });

export const complaintSchema = z.object({
  category: z.enum(["MAINTENANCE", "FOOD", "ROOM", "SECURITY", "BILLING", "OTHER"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  subject: z.string().trim().min(3).max(140),
  body: z.string().trim().min(5).max(2000),
});

export const visitorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  phone: z.string().trim().transform(normalizeNepalPhone).optional().or(z.literal("")),
  purpose: z.string().trim().max(200).optional().or(z.literal("")),
});

