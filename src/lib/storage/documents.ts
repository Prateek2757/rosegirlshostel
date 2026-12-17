import { createSupabaseAdminClient } from "@/src/lib/supabase/server";

export const PRIVATE_STORAGE_BUCKET = "hostel-private";

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function buildPrivateObjectKey(
  folder: string,
  ownerId: string,
  mime: string,
): string {
  const ext = ALLOWED_MIME_EXTENSIONS[mime];
  if (!ext) {
    throw new Error("Unsupported file type. Allowed: JPEG, PNG, WebP, PDF.");
  }
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, "");
  return `${safeFolder}/${ownerId}/${crypto.randomUUID()}.${ext}`;
}

export async function createSignedDownloadUrl(
  objectKey: string,
  expiresInSeconds = 120,
): Promise<string | null> {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .createSignedUrl(objectKey, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function createSignedUploadUrl(
  objectKey: string,
): Promise<{ signedUrl: string; token: string } | null> {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin.storage
    .from(PRIVATE_STORAGE_BUCKET)
    .createSignedUploadUrl(objectKey);

  if (error || !data) {
    return null;
  }
  return { signedUrl: data.signedUrl, token: data.token };
}

