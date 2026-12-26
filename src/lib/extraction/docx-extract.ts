/**
 * Lazy-loaded browser DOCX text extraction using mammoth.
 * Processes strictly in memory; discards ArrayBuffer when finished.
 */
export async function extractTextFromDocxBytes(bytes: Uint8Array): Promise<string> {
  const mammoth = await import("mammoth");
  try {
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const text = result.value.trim();
    if (!text) {
      throw new Error("emptyFile");
    }
    return text;
  } catch (err) {
    if (err instanceof Error && err.message === "emptyFile") {
      throw err;
    }
    throw new Error("corruptFile");
  }
}
