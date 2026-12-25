import { searchAdmin } from "@/server/modules/search/queries";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const results = await searchAdmin(query);
  if (!results) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(results, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
