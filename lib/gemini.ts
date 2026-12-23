import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { aiLabelsSchema, type AiLabels } from "./labels";

// Server code only: it uses GEMINI_API_KEY. Never import it from a client component.
// There is no "server-only" import here, because eval/run_eval.ts runs it outside Next.js.

// From ARCHITECTURE.md section 6. A change here makes the accuracy score out of date.
const PROMPT = `You describe photos of drains, canals and rivers for a pollution log.
Describe only what is visible. Do not guess the cause, the source or who is responsible.
Muddy brown water is usually silt: use "brown_silt".
Green water is usually algae or plants: use "green".
Use "unnatural_dye" only for colours such as red, purple, bright blue or bright pink in the water itself.
Ignore colours from reflections, boats, clothes and the sky.
If the photo is dark, blurred, far away or not of water, use "cannot_tell".`;

const LABELS_JSON_SCHEMA = z.toJSONSchema(aiLabelsSchema);

/** For both tries together, because the person is waiting for an answer. */
const TIME_LIMIT_MS = 20_000;
const TRIES = 2;
/** Gemini is sometimes too busy for a moment, so an instant retry fails too. */
const PAUSE_BEFORE_RETRY_MS = 2_000;

/**
 * Asks Gemini to label one photo. It never throws: any problem gives "failed".
 * Send the JPEG from cleanImage(), so that no GPS data leaves our server.
 * It takes only the photo on purpose. The user's note must never reach the prompt.
 */
export async function analysePhoto(image: Buffer): Promise<{
  status: "done" | "failed";
  labels: AiLabels | null;
  model: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    console.error("Photo check failed: GEMINI_API_KEY or GEMINI_MODEL is not set");
    return { status: "failed", labels: null, model: model || "not-set" };
  }

  const deadline = Date.now() + TIME_LIMIT_MS;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    if (attempt > 1) {
      if (Date.now() + PAUSE_BEFORE_RETRY_MS >= deadline) break;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_BEFORE_RETRY_MS));
    }
    const timeLeft = deadline - Date.now();
    if (timeLeft <= 0) break;
    try {
      const labels = await askGemini(image, apiKey, model, timeLeft);
      return { status: "done", labels, model };
    } catch (error) {
      // Remove the key first: Google sometimes repeats it in error messages.
      console.error(
        `Photo check try ${attempt} of ${TRIES} failed:`,
        errorText(error).replaceAll(apiKey, "[key]"),
      );
    }
  }
  return { status: "failed", labels: null, model };
}

/** The SDK often leaves Google's real reason, such as a wrong key, only in `body`. */
function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (!("body" in error) || typeof error.body !== "string") return error.message;
  return `${error.message} ${error.body.replace(/\s+/g, " ").slice(0, 300)}`;
}

async function askGemini(
  image: Buffer,
  apiKey: string,
  model: string,
  timeLimitMs: number,
): Promise<AiLabels> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create(
    {
      model,
      system_instruction: PROMPT,
      input: [
        {
          type: "image",
          data: image.toString("base64"),
          mime_type: "image/jpeg",
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: LABELS_JSON_SCHEMA,
      },
      generation_config: { thinking_level: "low" },
      store: false, // Don't keep the photo on Google's side for later retrieval.
    },
    // The SDK retries 4 times by default. We count the tries ourselves.
    { timeout_ms: timeLimitMs, retries: { strategy: "none" } },
  );
  if (interaction.status !== "completed" || !interaction.output_text) {
    throw new Error(`No answer from Gemini (status: ${interaction.status})`);
  }
  return aiLabelsSchema.parse(JSON.parse(interaction.output_text));
}
