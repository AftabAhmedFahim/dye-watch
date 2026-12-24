import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { analysePhoto } from "../lib/gemini";
import { cleanImage } from "../lib/image";
import { FOAM_LEVELS, WATER_COLOURS } from "../lib/labels";
import { z } from "zod";

const truthHeaders = [
  "file",
  "source",
  "licence",
  "water_colour",
  "foam",
  "outlet_visible",
  "people_visible",
] as const;

const truthRowSchema = z.strictObject({
  file: z.string().trim().min(1),
  source: z.string().trim().min(1),
  licence: z.string().trim().min(1),
  water_colour: z.enum(WATER_COLOURS),
  foam: z.enum(FOAM_LEVELS),
  outlet_visible: z.union([z.boolean(), z.literal("cannot_tell")]),
  people_visible: z.boolean(),
});

type TruthRow = z.infer<typeof truthRowSchema>;

const resultHeaders = [
  "file",
  "source",
  "licence",
  "status",
  "model",
  "expected_water_colour",
  "predicted_water_colour",
  "expected_foam",
  "predicted_foam",
  "expected_outlet_visible",
  "predicted_outlet_visible",
  "expected_people_visible",
  "predicted_people_visible",
  "reason",
] as const;

type ResultRow = Record<(typeof resultHeaders)[number], string>;

function parseCsvLine(line: string, lineNumber: number): string[] {
  const values: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    const next = line[index + 1];

    if (character === '"' && quoted && next === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      values.push(value);
      value = "";
    } else {
      value += character;
    }
  }

  if (quoted) {
    throw new Error(`Unclosed quote in truth.csv line ${lineNumber}.`);
  }

  values.push(value);
  return values;
}

function csvValue(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function toCsv(rows: ResultRow[]): string {
  return [
    resultHeaders.join(","),
    ...rows.map((row) => resultHeaders.map((header) => csvValue(row[header])).join(",")),
  ].join("\n") + "\n";
}

// Excel saves true as TRUE, so capital letters are fine.
function parseBoolean(value: string): boolean | "cannot_tell" | null {
  const text = value.toLowerCase();
  if (text === "true") return true;
  if (text === "false") return false;
  if (text === "cannot_tell") return "cannot_tell";
  return null;
}

function readTruthCsv(contents: string): TruthRow[] {
  // Excel can add an invisible mark (BOM) at the start of the file.
  const lines = contents.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length === 0) throw new Error("eval/truth.csv is empty.");

  const headers = parseCsvLine(lines[0], 1);
  if (headers.length !== truthHeaders.length || headers.some((header, index) => header !== truthHeaders[index])) {
    throw new Error(`truth.csv headers must be exactly: ${truthHeaders.join(", ")}`);
  }

  return lines.slice(1).map((line, rowIndex) => {
    const values = parseCsvLine(line, rowIndex + 2);
    if (values.length !== truthHeaders.length) {
      throw new Error(`truth.csv line ${rowIndex + 2} has ${values.length} fields; expected ${truthHeaders.length}.`);
    }

    const raw = Object.fromEntries(truthHeaders.map((header, index) => [header, values[index].trim()]));
    const parsed = {
      ...raw,
      outlet_visible: parseBoolean(raw.outlet_visible),
      people_visible: parseBoolean(raw.people_visible),
    };
    const checked = truthRowSchema.safeParse(parsed);
    if (!checked.success) {
      throw new Error(`Invalid truth.csv line ${rowIndex + 2}: ${checked.error.message}`);
    }
    return checked.data;
  });
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

type Answer = Awaited<ReturnType<typeof analysePhoto>>;

// The free Gemini plan allows only a few requests a minute, and one photo can use two.
const PAUSE_SECONDS = Number(process.env.EVAL_PAUSE_SECONDS ?? 25);
const RETRY_SECONDS = Number(process.env.EVAL_RETRY_SECONDS ?? 60);
const MAX_TRIES = 3;

// analysePhoto never throws. It returns status "failed", so check the status.
async function analyseWithRetry(image: Buffer, file: string): Promise<Answer> {
  let answer = await analysePhoto(image);
  for (let tries = 1; answer.status === "failed" && tries < MAX_TRIES; tries += 1) {
    console.log(`No answer for ${file}. Waiting ${RETRY_SECONDS} seconds, then try ${tries + 1} of ${MAX_TRIES}.`);
    await wait(RETRY_SECONDS * 1000);
    answer = await analysePhoto(image);
  }
  return answer;
}

// Finished answers, so a stopped run can continue. The key changes with the model or photo.
type Progress = Record<string, Answer>;

async function readProgress(progressPath: string): Promise<Progress> {
  try {
    return JSON.parse(await readFile(progressPath, "utf8")) as Progress;
  } catch {
    return {};
  }
}

function labelText(value: boolean | string | null): string {
  return value === null ? "" : String(value);
}

function makeResult(truth: TruthRow, response: Answer): ResultRow {
  const labels = response.labels;
  return {
    file: truth.file,
    source: truth.source,
    licence: truth.licence,
    status: response.status,
    model: response.model,
    expected_water_colour: truth.water_colour,
    predicted_water_colour: labels?.water_colour ?? "",
    expected_foam: truth.foam,
    predicted_foam: labels?.foam ?? "",
    expected_outlet_visible: labelText(truth.outlet_visible),
    predicted_outlet_visible: labelText(labels?.outlet_visible ?? null),
    expected_people_visible: labelText(truth.people_visible),
    predicted_people_visible: labelText(labels?.people_visible ?? null),
    reason: labels?.reason ?? "analysis failed",
  };
}

function same(expected: string, predicted: string): boolean {
  return predicted !== "" && expected === predicted;
}

async function main(): Promise<void> {
  const root = path.resolve(process.cwd());
  const truthPath = path.join(root, "eval", "truth.csv");
  const photosPath = path.join(root, "eval", "photos");
  const resultsPath = path.join(root, "eval", "results.csv");
  const truth = readTruthCsv(await readFile(truthPath, "utf8"));

  if (truth.length < 30) {
    throw new Error(`truth.csv has ${truth.length} labelled photos; add at least 30 before scoring.`);
  }
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
    throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL in .env.local before running the evaluation.");
  }

  const model = process.env.GEMINI_MODEL;

  // Clean every photo first, like the app does. This removes GPS data and finds bad files early.
  const photos = new Map<string, Awaited<ReturnType<typeof cleanImage>>>();
  const problems: string[] = [];
  for (const row of truth) {
    const imagePath = path.resolve(photosPath, row.file);
    const relativeImagePath = path.relative(photosPath, imagePath);
    if (relativeImagePath.startsWith("..") || path.isAbsolute(relativeImagePath)) {
      throw new Error(`Photo must stay inside eval/photos: ${row.file}`);
    }
    if (photos.has(row.file)) {
      problems.push(`${row.file}: listed twice in truth.csv`);
      continue;
    }
    try {
      photos.set(row.file, await cleanImage(await readFile(imagePath)));
    } catch (error) {
      problems.push(`${row.file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Fix these photos first. Nothing was sent to Gemini.\n${problems.join("\n")}`);
  }

  const progressPath = path.join(photosPath, ".progress.json");
  const progress = await readProgress(progressPath);
  const results: ResultRow[] = [];
  let sentBefore = false;

  console.log(`Model: ${model}. Photos: ${truth.length}.`);
  for (const row of truth) {
    const photo = photos.get(row.file)!;
    const key = `${model}:${photo.hash}`;
    let answer = progress[key];
    if (!answer) {
      if (sentBefore) await wait(PAUSE_SECONDS * 1000);
      answer = await analyseWithRetry(photo.image, row.file);
      sentBefore = true;
      if (answer.status === "done") {
        progress[key] = answer;
        await writeFile(progressPath, JSON.stringify(progress), "utf8");
      }
    }
    results.push(makeResult(row, answer));
    console.log(`Finished ${results.length} of ${truth.length}: ${row.file} (${answer.status})`);
  }

  await writeFile(resultsPath, toCsv(results), "utf8");

  const fields = [
    ["water_colour", "expected_water_colour", "predicted_water_colour"],
    ["foam", "expected_foam", "predicted_foam"],
    ["outlet_visible", "expected_outlet_visible", "predicted_outlet_visible"],
  ] as const;
  const mistakes = new Map<string, number>();
  const wrongRows = new Set<string>();

  for (const result of results) {
    for (const [name, expectedKey, predictedKey] of fields) {
      const expected = result[expectedKey];
      const predicted = result[predictedKey];
      if (!same(expected, predicted)) {
        wrongRows.add(result.file);
        const mistake = `${name}: ${expected} -> ${predicted || "failed"}`;
        mistakes.set(mistake, (mistakes.get(mistake) ?? 0) + 1);
      }
    }
  }

  console.log("\nScores:");
  for (const [name, expectedKey, predictedKey] of fields) {
    const correct = results.filter((result) => same(result[expectedKey], result[predictedKey])).length;
    console.log(`${name}: ${correct} of ${results.length}`);
  }
  const noAnswer = results.filter((result) => result.status === "failed").length;
  console.log(`No answer from Gemini: ${noAnswer} of ${results.length} (counted as wrong)`);
  if (noAnswer > 0) console.log("Run npm run eval again later. It retries only the photos with no answer.");
  console.log("\nWrong answers:");
  console.log(wrongRows.size === 0 ? "none" : [...wrongRows].join(", "));
  const commonMistake = [...mistakes.entries()].sort((a, b) => b[1] - a[1])[0];
  console.log(`Most common mistake: ${commonMistake ? `${commonMistake[0]} (${commonMistake[1]})` : "none"}`);
  console.log(`Saved ${results.length} answers to eval/results.csv`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
