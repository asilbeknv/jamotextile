/**
 * Rules for customer reference images. The type is decided from the file's
 * first bytes, never from its name or the browser-reported type.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type ImageMime = keyof typeof IMAGE_TYPES;

/** The accept attribute for <input type="file">. */
export const IMAGE_ACCEPT = Object.keys(IMAGE_TYPES).join(",");

export function detectImageType(bytes: Uint8Array): ImageMime | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export const UPLOAD_ERROR = {
  too_big: "Файл больше 5 МБ",
  bad_type: "Допустимые форматы: JPEG, PNG, WEBP",
  empty: "Файл пустой",
} as const;

export type UploadError = keyof typeof UPLOAD_ERROR;

/** Validates size and content type; returns the detected type or an error code. */
export function checkImage(bytes: Uint8Array): { ok: true; mime: ImageMime } | { ok: false; error: UploadError } {
  if (bytes.length === 0) return { ok: false, error: "empty" };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "too_big" };
  const mime = detectImageType(bytes);
  return mime ? { ok: true, mime } : { ok: false, error: "bad_type" };
}
