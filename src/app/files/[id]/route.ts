import { NextResponse, type NextRequest } from "next/server";
import { getAdmin, getCustomer } from "@/server/auth/guards";
import { readImageFor } from "@/server/services/uploads";

/** Serves an uploaded image to JAMO admins and to the uploader's company. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await getAdmin();
  const customer = admin ? null : await getCustomer();
  if (!admin && !customer) return new NextResponse(null, { status: 401 });

  const file = await readImageFor(id, admin ? { admin: true } : { companyId: customer!.company.id });
  if (!file) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
