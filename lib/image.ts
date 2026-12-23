import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";

const MAX_SIDE_PX = 1600;
const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

/**
 * Makes the only version of a photo that we may save or send to Gemini.
 * Throws if the file isn't a readable JPEG, PNG or WebP image.
 * The hash is of the cleaned photo, so a change in hidden data alone doesn't make it a new photo.
 */
export async function cleanImage(
  input: Buffer,
): Promise<{ image: Buffer; hash: string }> {
  // Look at the content, not the file name. sharp would also open SVG and other formats.
  const { format } = await sharp(input).metadata();
  if (!ALLOWED_FORMATS.includes(format)) {
    throw new Error(`Photo format not allowed: ${format}`);
  }

  // sharp drops EXIF, GPS and all other metadata unless we ask it to keep them. Never add
  // keepMetadata(), withMetadata(), keepExif() or withExif() here.
  const image = await sharp(input)
    .autoOrient() // Before the EXIF is dropped, because it says which way is up.
    .resize({
      width: MAX_SIDE_PX,
      height: MAX_SIDE_PX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "white" }) // JPEG has no transparency.
    .jpeg({ quality: 85 })
    .toBuffer();

  return { image, hash: createHash("sha256").update(image).digest("hex") };
}
