import "server-only";
import type { AiLabels } from "./labels";

// STUB. It never calls Gemini, so every photo comes back as "failed".
// Keep this signature: the report API and the accuracy test both use it.
// The prompt and the rules are in ARCHITECTURE.md section 6.
export async function analysePhoto(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  image: Buffer,
): Promise<{
  status: "done" | "failed";
  labels: AiLabels | null;
  model: string;
}> {
  return {
    status: "failed",
    labels: null,
    model: process.env.GEMINI_MODEL || "not-set",
  };
}
