import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { riverColourSchema, type RiverColour } from "./types";

/** Returns null if the file is missing or broken. The chart then says so. */
export async function getRiverColour(): Promise<RiverColour | null> {
  try {
    const file = path.join(process.cwd(), "data", "river_colour.json");
    return riverColourSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    console.error("Could not read data/river_colour.json", error);
    return null;
  }
}
