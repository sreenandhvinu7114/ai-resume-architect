import { MAX_OCR_IMAGE_BYTES } from "@/lib/security/file-validate";

export interface PreparedImage {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  width: number;
  height: number;
  byteSize: number;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Failed to read image data."));
        return;
      }
      resolve(result.replace(/^data:[^;]+;base64,/, ""));
    };
    reader.onerror = () => reject(new Error("Failed to read image blob."));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Image compression failed."));
        else resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Resizes and compresses an image or canvas in the browser so OCR payloads
 * always stay safely below Vercel's 4.5 MB request body limit.
 */
export async function compressCanvasForOcr(
  sourceCanvas: HTMLCanvasElement,
  maxDimension = 1800
): Promise<PreparedImage> {
  const ratio = Math.min(1, maxDimension / Math.max(sourceCanvas.width, sourceCanvas.height));
  const width = Math.max(1, Math.round(sourceCanvas.width * ratio));
  const height = Math.max(1, Math.round(sourceCanvas.height * ratio));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = width;
  workCanvas.height = height;
  const ctx = workCanvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(sourceCanvas, 0, 0, width, height);

  let quality = 0.82;
  let blob = await canvasToBlob(workCanvas, "image/jpeg", quality);
  while (blob.size > MAX_OCR_IMAGE_BYTES && quality > 0.35) {
    quality -= 0.12;
    blob = await canvasToBlob(workCanvas, "image/jpeg", quality);
  }

  // If still too large, downscale further
  if (blob.size > MAX_OCR_IMAGE_BYTES) {
    const shrunk = document.createElement("canvas");
    shrunk.width = Math.max(1, Math.round(width * 0.7));
    shrunk.height = Math.max(1, Math.round(height * 0.7));
    const sctx = shrunk.getContext("2d");
    if (!sctx) throw new Error("Canvas 2D context unavailable.");
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, shrunk.width, shrunk.height);
    sctx.drawImage(workCanvas, 0, 0, shrunk.width, shrunk.height);
    blob = await canvasToBlob(shrunk, "image/jpeg", 0.65);
    const base64 = await blobToBase64(blob);
    shrunk.width = 0;
    shrunk.height = 0;
    workCanvas.width = 0;
    workCanvas.height = 0;
    return { base64, mimeType: "image/jpeg", width, height, byteSize: blob.size };
  }

  const base64 = await blobToBase64(blob);
  // Release canvas memory immediately
  workCanvas.width = 0;
  workCanvas.height = 0;
  return { base64, mimeType: "image/jpeg", width, height, byteSize: blob.size };
}

export async function prepareImageFileForOcr(file: File): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");
    ctx.drawImage(img, 0, 0);

    const prepared = await compressCanvasForOcr(canvas);
    canvas.width = 0;
    canvas.height = 0;
    return prepared;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
