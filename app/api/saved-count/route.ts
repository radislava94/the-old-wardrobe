import { viewerSavedCount } from "@/lib/favourites/viewer";

export async function GET() {
  const count = await viewerSavedCount();
  return Response.json(
    { count },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
