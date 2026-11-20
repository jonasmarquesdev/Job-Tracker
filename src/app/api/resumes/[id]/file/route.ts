import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { RESUME_DIR } from "@/lib/storage";

/** Serve o PDF original de um currículo (armazenado fora de /public). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resume = await prisma.resume.findUnique({ where: { id } });
  if (!resume?.filePath) return new Response("Arquivo não encontrado", { status: 404 });

  // path.basename impede path traversal mesmo que o banco seja adulterado
  const file = await readFile(path.join(RESUME_DIR, path.basename(resume.filePath))).catch(() => null);
  if (!file) return new Response("Arquivo não encontrado", { status: 404 });

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${encodeURIComponent(resume.fileName)}"`,
    },
  });
}
