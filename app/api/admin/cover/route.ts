import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin/access";

export const runtime = "nodejs";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4_000_000;

export async function POST(request: Request): Promise<NextResponse> {
  const admin = await getAdmin();
  if (!admin) return new NextResponse(null, { status: 404 });
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !TYPES.has(file.type) || file.size < 1 || file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(0, 40);
  try {
    const blob = await put(`blog-covers/${crypto.randomUUID()}-${safeName}`, file, {
      access: "public",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return NextResponse.json({ ok: true, url: blob.url });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
