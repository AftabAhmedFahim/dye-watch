import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isDemoMode } from "@/lib/demo-data";
import { analysePhoto } from "@/lib/gemini";
import { cleanImage } from "@/lib/image";
import { createSupabaseServer, PHOTO_BUCKET } from "@/lib/supabase-server";
import { DHAKA_AREA } from "@/lib/types";

/** Seconds. Gemini alone may take 20. */
export const maxDuration = 60;

/** Vercel refuses requests over 4.5 MB, so the form must shrink the photo first. */
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_NOTE_LENGTH = 300;

const NO_PIN = "Put a pin on the map to show the place.";
const OUTSIDE = "The pin must be inside the Dhaka area.";
const BAD_TIME = "Choose the date and time of the photo.";

/** Form fields are text. An empty one must not become 0. */
const coordinate = (min: number, max: number) =>
  z
    .string(NO_PIN)
    .trim()
    .min(1, NO_PIN)
    .transform(Number)
    .pipe(z.number(NO_PIN).min(min, OUTSIDE).max(max, OUTSIDE));

const fieldsSchema = z.object({
  lat: coordinate(DHAKA_AREA.minLat, DHAKA_AREA.maxLat),
  lng: coordinate(DHAKA_AREA.minLng, DHAKA_AREA.maxLng),
  taken_at: z.iso.datetime({ offset: true, error: BAD_TIME }),
  note: z
    .string("The note must be text.")
    .trim()
    .max(MAX_NOTE_LENGTH, `The note can have up to ${MAX_NOTE_LENGTH} letters.`)
    .nullable()
    .transform((note) => note || null),
});

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

/** The steps are in ARCHITECTURE.md section 5. */
export async function POST(request: Request) {
  if (isDemoMode()) {
    return fail(503, "Demo mode is on, so reports are not saved.");
  }

  // 1. Check the input.
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "The report could not be read. Please send it again.");
  }
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return fail(400, "Add a photo.");
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return fail(413, "The photo is too large. It can be up to 4 MB.");
  }
  const fields = fieldsSchema.safeParse({
    lat: form.get("lat"),
    lng: form.get("lng"),
    taken_at: form.get("taken_at"),
    note: form.get("note"),
  });
  if (!fields.success) return fail(400, fields.error.issues[0].message);

  // 2 and 3. Clean the photo and hash it.
  let cleaned: Awaited<ReturnType<typeof cleanImage>>;
  try {
    cleaned = await cleanImage(Buffer.from(await photo.arrayBuffer()));
  } catch {
    return fail(400, "The photo must be a JPEG, PNG or WebP image.");
  }

  // 4. Save the photo and the row.
  const id = randomUUID();
  try {
    if (!(await saveReport(id, cleaned, fields.data))) {
      return fail(409, "This photo was already sent.");
    }
  } catch (error) {
    console.error("Saving a report failed:", errorMessage(error));
    return fail(503, "Could not save. Please try again.");
  }

  // 5. The report is safe now, so nothing below may turn it into an error.
  // Only the photo goes to Gemini, never the note.
  return Response.json(
    { id, ai_status: await labelReport(id, cleaned.image) },
    { status: 201 },
  );
}

/** Returns false if the same photo is already saved. Throws if saving fails. */
async function saveReport(
  id: string,
  { image, hash }: { image: Buffer; hash: string },
  fields: z.infer<typeof fieldsSchema>,
): Promise<boolean> {
  const supabase = createSupabaseServer();

  const existing = await supabase
    .from("reports")
    .select("id")
    .eq("photo_hash", hash)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return false;

  const photoPath = `reports/${id}.jpg`;
  const bucket = supabase.storage.from(PHOTO_BUCKET);
  const upload = await bucket.upload(photoPath, image, {
    contentType: "image/jpeg",
  });
  if (upload.error) throw upload.error;

  const insert = await supabase
    .from("reports")
    .insert({ id, ...fields, photo_path: photoPath, photo_hash: hash });
  if (!insert.error) return true;

  // Don't leave a photo behind that has no report.
  const removal = await bucket.remove([photoPath]);
  if (removal.error) {
    console.error(`Could not remove ${photoPath}:`, removal.error.message);
  }
  // Two people can send the same photo at the same moment. The database decides.
  const UNIQUE_VIOLATION = "23505";
  if (insert.error.code === UNIQUE_VIOLATION) return false;
  throw insert.error;
}

/** Saves the labels exactly as Gemini returned them. Never throws. */
async function labelReport(
  id: string,
  image: Buffer,
): Promise<"done" | "failed"> {
  const { status, labels, model } = await analysePhoto(image);
  try {
    const { error } = await createSupabaseServer()
      .from("reports")
      .update({ ai_status: status, ai_labels: labels, ai_model: model })
      .eq("id", id)
      .eq("ai_status", "pending"); // Saved labels never change.
    if (error) throw error;
    return status;
  } catch (error) {
    console.error(`Saving the labels of ${id} failed:`, errorMessage(error));
    return "failed";
  }
}

/** Only the message. Database details can repeat the note and the place. */
function errorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}
