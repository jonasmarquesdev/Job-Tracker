"use server";

import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { extractPdfText, type ExtractedPdf } from "@/lib/pdf";
import { RESUME_DIR } from "@/lib/storage";
import { str, type FormState } from "@/lib/validation";

const MAX_SIZE = 8 * 1024 * 1024;

/** Checagem estrutural: `instanceof File` pode falhar entre realms (undici × global). */
function isFile(v: FormDataEntryValue | null): v is File {
  return typeof v === "object" && v !== null && typeof (v as Blob).arrayBuffer === "function";
}

export async function uploadResume(_: FormState, fd: FormData): Promise<FormState> {
  const file = fd.get("file");
  const name = str(fd, "name").trim();

  if (!isFile(file) || file.size === 0) return { errors: { file: ["Selecione um arquivo PDF"] } };
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
    return { errors: { file: ["O arquivo precisa ser um PDF"] } };
  if (file.size > MAX_SIZE) return { errors: { file: ["Tamanho máximo: 8 MB"] } };

  const buffer = Buffer.from(await file.arrayBuffer());
  let extracted: ExtractedPdf;
  try {
    extracted = await extractPdfText(buffer);
  } catch (e) {
    console.error("[uploadResume]", e);
    return { errors: { file: ["Não foi possível ler o PDF (arquivo corrompido ou protegido?)"] } };
  }
  if (extracted.text.length < 30)
    return {
      errors: {
        file: ["Pouco texto extraído. O PDF parece ser uma imagem escaneada; exporte um PDF com texto selecionável."],
      },
    };

  await mkdir(RESUME_DIR, { recursive: true });
  const storedName = `${randomUUID()}.pdf`;
  await writeFile(path.join(RESUME_DIR, storedName), buffer);

  const makeActive = fd.get("active") === "on" || (await prisma.resume.count()) === 0;
  await prisma.$transaction(async (tx) => {
    if (makeActive) await tx.resume.updateMany({ data: { isActive: false } });
    await tx.resume.create({
      data: {
        name: name || file.name.replace(/\.pdf$/i, ""),
        fileName: file.name,
        filePath: storedName,
        fileSize: file.size,
        mimeType: "application/pdf",
        pageCount: extracted.pageCount,
        text: extracted.text,
        isActive: makeActive,
      },
    });
  });

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Currículo enviado: ${extracted.text.length.toLocaleString("pt-BR")} caracteres extraídos de ${extracted.pageCount} página(s).`,
  };
}

/** Salva um currículo gerado pelo otimizador como nova versão (somente texto). */
export async function saveGeneratedResume(fd: FormData) {
  const text = str(fd, "text").trim();
  const jobId = str(fd, "jobId");
  if (text.length < 30) return;
  const name = str(fd, "name").trim() || `CV otimizado (${str(fd, "baseName")})`;
  const makeActive = fd.get("active") === "on";

  const created = await prisma.$transaction(async (tx) => {
    if (makeActive) await tx.resume.updateMany({ data: { isActive: false } });
    return tx.resume.create({
      data: {
        name,
        fileName: "gerado-pelo-otimizador.txt",
        filePath: null,
        mimeType: "text/plain",
        fileSize: Buffer.byteLength(text, "utf8"),
        pageCount: 0,
        text,
        isActive: makeActive,
      },
    });
  });

  revalidatePath("/", "layout");
  redirect(jobId ? `/vagas/${jobId}?resume=${created.id}` : "/curriculos");
}

export async function setActiveResume(id: string) {
  await prisma.$transaction([
    prisma.resume.updateMany({ data: { isActive: false } }),
    prisma.resume.update({ where: { id }, data: { isActive: true } }),
  ]);
  revalidatePath("/", "layout");
}

export async function renameResume(id: string, fd: FormData) {
  const name = str(fd, "name").trim();
  if (name) await prisma.resume.update({ where: { id }, data: { name } });
  revalidatePath("/", "layout");
}

export async function deleteResume(id: string) {
  const resume = await prisma.resume.delete({ where: { id } });
  if (resume.filePath) await unlink(path.join(RESUME_DIR, resume.filePath)).catch(() => {});
  if (resume.isActive) {
    const next = await prisma.resume.findFirst({ orderBy: { createdAt: "desc" } });
    if (next) await prisma.resume.update({ where: { id: next.id }, data: { isActive: true } });
  }
  revalidatePath("/", "layout");
}
