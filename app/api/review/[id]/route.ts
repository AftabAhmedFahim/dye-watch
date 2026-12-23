// STUB. It changes nothing.
// To do: check the login and REVIEWER_EMAILS here first, not only on the page.
// Then check the body with reviewActionSchema from "@/lib/types".
export async function POST() {
  return Response.json(
    { error: "Reviewing is not built yet." },
    { status: 501 },
  );
}
