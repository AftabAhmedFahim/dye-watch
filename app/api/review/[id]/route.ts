import { z } from "zod";
import { createSupabaseServer } from "@/lib/supabase-server";
import { aiLabelsSchema } from "@/lib/labels";
import { checkReviewerAuth, nextOutletCode } from "@/app/review/auth";

const requestSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("reject") }),
  z.strictObject({
    action: z.literal("approve"),
    final_labels: aiLabelsSchema,
    outlet_id: z.uuid().optional(),
    new_outlet: z.literal(true).optional(),
  }).refine((value) => Boolean(value.outlet_id) !== Boolean(value.new_outlet), {
    message: "Choose one existing outlet or create a new outlet.",
  }),
]);

function failure(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let authResult;
  try {
    authResult = await checkReviewerAuth();
  } catch {
    return failure("Reviewer authentication is not configured.", 503);
  }
  if (!authResult.ok) {
    if (authResult.reason === "forbidden") {
      return failure("This account cannot review reports.", 403);
    }
    return failure("Sign in to review reports.", 401);
  }
  const { reviewer } = authResult;

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return failure("Report id is not valid.", 400);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return failure("Request body must be valid JSON.", 400);
  }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return failure("Review details are not valid.", 400);

  try {
    const supabase = createSupabaseServer();
    const { data: report, error: readError } = await supabase
      .from("reports")
      .select("id, lat, lng, status, ai_labels")
      .eq("id", id)
      .maybeSingle();
    if (readError) return failure("Could not load this report.", 500);
    if (!report) return failure("Report was not found.", 404);
    if (report.status !== "pending") return failure("This report has already been reviewed.", 409);

    if (parsed.data.action === "reject") {
      const { data, error } = await supabase.from("reports").update({
        status: "rejected",
        reviewed_by: reviewer.id,
        reviewed_at: new Date().toISOString(),
      }).eq("id", id).eq("status", "pending").select("id").maybeSingle();
      if (error) return failure("Could not reject this report.", 500);
      if (!data) return failure("This report has already been reviewed.", 409);
      return Response.json({ status: "rejected" }, { headers: { "Cache-Control": "no-store" } });
    }

    if (parsed.data.final_labels.people_visible) {
      return failure("This photo shows a person. Cropping is not available yet; reject the report.", 422);
    }

    let outletId = parsed.data.outlet_id;
    if (parsed.data.new_outlet) {
      const { data: existing, error: outletReadError } = await supabase.from("outlets").select("code").like("code", "BG-%");
      if (outletReadError) return failure("Could not find the next outlet code.", 500);
      const code = nextOutletCode((existing ?? []).map((outlet) => outlet.code));
      const { data: created, error: createError } = await supabase.from("outlets").insert({
        code,
        lat: report.lat,
        lng: report.lng,
      }).select("id").single();
      if (createError || !created) return failure("Could not create the next outlet code. Please retry.", 409);
      outletId = created.id;
    } else if (outletId) {
      const { data: outlet, error: outletError } = await supabase.from("outlets").select("id").eq("id", outletId).maybeSingle();
      if (outletError || !outlet) return failure("Choose an existing outlet.", 400);
    }

    const { data, error } = await supabase.from("reports").update({
      status: "approved",
      outlet_id: outletId,
      final_labels: parsed.data.final_labels,
      reviewed_by: reviewer.id,
      reviewed_at: new Date().toISOString(),
    }).eq("id", id).eq("status", "pending").select("id").maybeSingle();
    if (error) return failure("Could not approve this report.", 500);
    if (!data) return failure("This report has already been reviewed.", 409);
    return Response.json({ status: "approved" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return failure("Review service is unavailable.", 503);
  }
}
