import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { analysePhoto } from "../lib/gemini";
import {
  FOAM_LEVELS,
  WATER_COLOURS,
  type AiLabels,
} from "../lib/labels";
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

function parseBoolean(value: string): boolean | "cannot_tell" | null {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "cannot_tell") return "cannot_tell";
  return null;
}

function readTruthCsv(contents: string): TruthRow[] {
  const lines = contents.split(/\r?\n/).filter((line) => line.trim() !== "");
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

function isQuotaError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /quota|rate.?limit|resource.?exhausted|429|too many requests/i.test(message);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function analyseWithQuotaRetry(image: Buffer): Promise<{
  status: "done" | "failed";
  labels: AiLabels | null;
  model: string;
}> {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await analysePhoto(image);
    } catch (error) {
      if (!isQuotaError(error) || attempt === maxAttempts) throw error;
      const seconds = 10 * attempt;
      console.log(`Free Gemini limit reached; waiting ${seconds} seconds before retry ${attempt + 1} of ${maxAttempts}.`);
      await wait(seconds * 1000);
    }
  }
  throw new Error("Unreachable retry state.");
}

function labelText(value: boolean | string | null): string {
  return value === null ? "" : String(value);
}

function makeResult(truth: TruthRow, response: Awaited<ReturnType<typeof analysePhoto>>): ResultRow {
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

  const results: ResultRow[] = [];
  for (const row of truth) {
    const imagePath = path.resolve(photosPath, row.file);
    const relativeImagePath = path.relative(photosPath, imagePath);
    if (relativeImagePath.startsWith("..") || path.isAbsolute(relativeImagePath)) {
      throw new Error(`Photo must stay inside eval/photos: ${row.file}`);
    }
    let response: Awaited<ReturnType<typeof analysePhoto>>;
    try {
      response = await analyseWithQuotaRetry(await readFile(imagePath));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Failed ${row.file}: ${message}`);
      response = { status: "failed", labels: null, model: process.env.GEMINI_MODEL };
    }
    results.push(makeResult(row, response));
    console.log(`Finished ${results.length} of ${truth.length}: ${row.file}`);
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
