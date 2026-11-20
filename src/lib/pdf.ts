import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

export interface ExtractedPdf {
  text: string;
  pageCount: number;
}

/**
 * Extrai o texto de um PDF no servidor usando `unpdf`
 * (build do pdf.js da Mozilla preparado para Node/serverless, sem worker).
 */
export async function extractPdfText(buffer: Buffer): Promise<ExtractedPdf> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { totalPages, text } = await extractText(pdf, { mergePages: true });
  const clean = text
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text: clean, pageCount: totalPages };
}
