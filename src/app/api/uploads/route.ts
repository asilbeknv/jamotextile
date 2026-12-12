import { NextResponse, type NextRequest } from "next/server";
import { getCustomer } from "@/server/auth/guards";
import { rateLimit } from "@/server/auth/rate-limit";
import { saveImage } from "@/server/services/uploads";
import { MAX_UPLOAD_BYTES, UPLOAD_ERROR } from "@/domain/upload-rules";

/** Customer uploads one reference image (multipart field "file"). Returns { id }. */
export async function POST(req: NextRequest) {
  // Same-origin only: the session cookie is SameSite=Lax, and we also check Origin.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "Запрос отклонён" }, { status: 403 });
  }
  const user = await getCustomer();
  if (!user) return NextResponse.json({ error: "Войдите в кабинет" }, { status: 401 });

  const rl = rateLimit(`upload:${user.id}`, 60, 60 * 60 * 1000);
  if (!rl.ok) return NextResponse.json({ error: "Слишком много загрузок. Попробуйте позже." }, { status: 429 });

  // Reject oversized requests before reading the body.
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) return NextResponse.json({ error: UPLOAD_ERROR.too_big }, { status: 413 });

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Не удалось прочитать файл" }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Выберите файл" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: UPLOAD_ERROR.too_big }, { status: 413 });

  const saved = await saveImage(user.id, new Uint8Array(await file.arrayBuffer()));
  if (!saved.ok) return NextResponse.json({ error: UPLOAD_ERROR[saved.error] }, { status: saved.error === "too_big" ? 413 : 415 });
  return NextResponse.json({ id: saved.id });
}
