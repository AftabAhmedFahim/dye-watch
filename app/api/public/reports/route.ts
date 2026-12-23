import { getPublicReports } from "@/lib/public-reports";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getPublicReports());
  } catch (error) {
    console.error("GET /api/public/reports failed", error);
    return Response.json(
      { error: "Could not load reports. Please try again." },
      { status: 503 },
    );
  }
}
