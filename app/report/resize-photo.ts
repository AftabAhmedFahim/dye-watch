const MAX_EDGE_PX = 1600;
const TARGET_MAX_BYTES = 3.8 * 1024 * 1024;
const QUALITIES = [0.85, 0.72, 0.58] as const;

export type ShrunkPhoto = {
  file: File;
  width: number;
  height: number;
  bytes: number;
};

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode photo."));
      },
      "image/jpeg",
      quality,
    );
  });
}

async function decodeImage(
  file: File,
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement if createImageBitmap can't decode this format.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load photo."));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

/**
 * Shrinks a photo in the browser to at most 1600 px on its longest side
 * and encodes it as JPEG. Drawing to canvas also drops EXIF/GPS metadata.
 */
export async function shrinkPhoto(file: File): Promise<ShrunkPhoto> {
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Please choose a photo (JPEG, PNG or WebP).");
  }

  let decoded: Awaited<ReturnType<typeof decodeImage>>;
  try {
    decoded = await decodeImage(file);
  } catch {
    throw new Error(
      "Could not open this photo. Please choose a JPEG, PNG or WebP photo.",
    );
  }

  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new Error("This photo appears to be empty.");
    }

    const longest = Math.max(decoded.width, decoded.height);
    const scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Your browser could not process this photo.");
    }

    // White background in case a PNG or WebP has transparency.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    decoded.draw(ctx, width, height);

    let blob: Blob | null = null;
    for (const quality of QUALITIES) {
      blob = await canvasToJpegBlob(canvas, quality);
      if (blob.size <= TARGET_MAX_BYTES) break;
    }

    if (!blob) {
      throw new Error("Could not shrink this photo. Please try another.");
    }
    if (blob.size > 4 * 1024 * 1024) {
      throw new Error("This photo is still over 4 MB. Please choose a smaller one.");
    }

    const shrunkFile = new File([blob], "report.jpg", {
      type: "image/jpeg",
    });

    return {
      file: shrunkFile,
      width,
      height,
      bytes: shrunkFile.size,
    };
  } finally {
    decoded.cleanup();
  }
}
