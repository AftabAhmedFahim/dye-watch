import "server-only";

// STUB. It throws, so no photo can be saved before the EXIF removal works.
// To do: rotate, resize to 1600 px, re-encode as JPEG (this drops EXIF and GPS), then hash.
export async function cleanImage(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  input: Buffer,
): Promise<{ image: Buffer; hash: string }> {
  throw new Error("cleanImage is not built yet");
}
