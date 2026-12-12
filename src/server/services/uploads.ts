import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { checkImage, IMAGE_TYPES, type UploadError } from "@/domain/upload-rules";

/** Where uploaded files live on disk. Not under /public: files are served only through /files/[id]. */
export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || "storage/uploads");
}

export async function saveImage(customerUserId: string, bytes: Uint8Array): Promise<{ ok: true; id: string } | { ok: false; error: UploadError }> {
  const check = checkImage(bytes);
  if (!check.ok) return check;
  const fileName = `${randomUUID()}.${IMAGE_TYPES[check.mime]}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), fileName), bytes);
  const upload = await db.upload.create({ data: { customerUserId, fileName, mime: check.mime, size: bytes.length } });
  return { ok: true, id: upload.id };
}

/**
 * Returns the file if the viewer may see it: any active admin, or a customer
 * from the same company as the uploader. Otherwise null (reported as 404).
 */
export async function readImageFor(id: string, viewer: { admin: boolean } | { companyId: string }) {
  const upload = await db.upload.findUnique({ where: { id }, include: { customerUser: { select: { companyId: true } } } });
  if (!upload) return null;
  if (!("admin" in viewer) && upload.customerUser.companyId !== viewer.companyId) return null;
  try {
    const bytes = await readFile(path.join(uploadDir(), upload.fileName));
    return { bytes, mime: upload.mime };
  } catch {
    return null;
  }
}

/** Keeps only upload ids that belong to this customer (anything else is ignored, not attached). */
export async function ownUploadIds(customerUserId: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await db.upload.findMany({ where: { id: { in: ids }, customerUserId }, select: { id: true } });
  return new Set(rows.map((r) => r.id));
}
