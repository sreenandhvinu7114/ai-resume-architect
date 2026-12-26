export type SupportedFileKind = "pdf" | "docx" | "jpeg" | "png" | "webp";

export interface FileValidationResult {
  ok: boolean;
  kind?: SupportedFileKind;
  mimeType?: string;
  error?: string;
}

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB client-side raw cap before browser compression
export const MAX_OCR_IMAGE_BYTES = 2_400_000; // ~3.2 MB base64, keeps total JSON payload under 3.8 MB

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

export function detectFileKindFromBytes(bytes: Uint8Array): SupportedFileKind | null {
  // PDF: %PDF-
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "pdf";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }
  // JPEG: FF D8 FF
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "jpeg";
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  // DOCX (ZIP archive): PK 03 04
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return "docx";
  }
  return null;
}

const ALLOWED_EXT_MAP: Record<string, SupportedFileKind> = {
  pdf: "pdf",
  docx: "docx",
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
};

const KIND_MIME_MAP: Record<SupportedFileKind, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function validateUploadBytes(
  fileName: string,
  bytes: Uint8Array
): FileValidationResult {
  if (bytes.length === 0) {
    return { ok: false, error: "emptyFile" };
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "fileTooLarge" };
  }

  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const expectedKind = ALLOWED_EXT_MAP[ext];
  if (!expectedKind) {
    return { ok: false, error: "invalidFileType" };
  }

  const detectedKind = detectFileKindFromBytes(bytes);
  if (!detectedKind || detectedKind !== expectedKind) {
    return { ok: false, error: "invalidFileType" };
  }

  return {
    ok: true,
    kind: detectedKind,
    mimeType: KIND_MIME_MAP[detectedKind],
  };
}

export function validateBase64Image(
  base64: string,
  declaredMime: "image/jpeg" | "image/png" | "image/webp"
): boolean {
  try {
    const clean = base64.replace(/^data:[^;]+;base64,/, "");
    const binary =
      typeof Buffer !== "undefined"
        ? Buffer.from(clean.slice(0, 64), "base64")
        : Uint8Array.from(atob(clean.slice(0, 64)), (c) => c.charCodeAt(0));
    const bytes = new Uint8Array(binary);
    const detected = detectFileKindFromBytes(bytes);
    if (!detected) return false;
    return KIND_MIME_MAP[detected] === declaredMime;
  } catch {
    return false;
  }
}
