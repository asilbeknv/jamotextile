import { test } from "node:test";
import assert from "node:assert/strict";
import { checkImage, detectImageType, MAX_UPLOAD_BYTES } from "./upload-rules";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = new Uint8Array([..."RIFF"].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0))));

test("detects JPEG, PNG and WEBP from content", () => {
  assert.equal(detectImageType(jpeg), "image/jpeg");
  assert.equal(detectImageType(png), "image/png");
  assert.equal(detectImageType(webp), "image/webp");
});

test("rejects other content even if named like an image", () => {
  assert.equal(detectImageType(new TextEncoder().encode("GIF89a....")), null);
  assert.equal(detectImageType(new TextEncoder().encode("<svg xmlns=...>")), null);
  assert.equal(detectImageType(new TextEncoder().encode("%PDF-1.7")), null);
});

test("size limit is 5 MB", () => {
  const ok = new Uint8Array(MAX_UPLOAD_BYTES);
  ok.set(jpeg);
  assert.equal(checkImage(ok).ok, true);
  const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
  big.set(jpeg);
  assert.deepEqual(checkImage(big), { ok: false, error: "too_big" });
  assert.deepEqual(checkImage(new Uint8Array()), { ok: false, error: "empty" });
});
