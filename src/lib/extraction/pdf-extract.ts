import { compressCanvasForOcr, type PreparedImage } from "./image-prep";

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  needsOcr: boolean;
  ocrPages: PreparedImage[];
  truncatedPages: boolean;
}

const MAX_PDF_PAGES_TEXT = 12;
const MAX_PDF_PAGES_OCR = 3;

/**
 * Lazy-loaded browser PDF text extraction using local pdf.worker.min.mjs
 * (never leaks PDF contents to any CDN). Falls back to rendering pages
 * for user-approved OCR only if no readable text layer is present.
 */
export async function extractTextFromPdfBytes(
  bytes: Uint8Array,
  renderOcrPages = false
): Promise<PdfExtractionResult> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  // Copy bytes so pdf.js worker transfer doesn't detach caller's buffer if reused
  const copy = new Uint8Array(bytes);
  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    useSystemFonts: true,
  });

  let pdfDoc: Awaited<typeof loadingTask.promise> | null = null;
  try {
    pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;
    const pagesToRead = Math.min(totalPages, MAX_PDF_PAGES_TEXT);
    const truncatedPages = totalPages > MAX_PDF_PAGES_TEXT;

    const pageTexts: string[] = [];
    for (let i = 1; i <= pagesToRead; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      const lines = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (lines) {
        pageTexts.push(lines);
      }
      page.cleanup();
    }

    const fullText = pageTexts.join("\n\n").trim();
    const needsOcr = fullText.length < 30;
    const ocrPages: PreparedImage[] = [];

    if (needsOcr && renderOcrPages) {
      const ocrCount = Math.min(totalPages, MAX_PDF_PAGES_OCR);
      for (let i = 1; i <= ocrCount; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const prepared = await compressCanvasForOcr(canvas, 1600);
          ocrPages.push(prepared);
        }
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
    }

    return {
      text: fullText,
      pageCount: totalPages,
      needsOcr,
      ocrPages,
      truncatedPages,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("password")) {
      throw new Error("passwordProtected");
    }
    throw new Error("corruptFile");
  } finally {
    await loadingTask.destroy();
  }
}
