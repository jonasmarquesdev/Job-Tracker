"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { companySchema, str, type FormState } from "@/lib/validation";

function readCompany(fd: FormData) {
  return companySchema.safeParse({
    name: str(fd, "name"),
    linkedinUrl: str(fd, "linkedinUrl"),
    notes: str(fd, "notes"),
  });
}

/**
 * Cria empresa. Se o botão "Salvar e cadastrar vaga" foi usado (intent=job),
 * segue direto para o formulário de vaga com a empresa pré-selecionada.
 */
export async function createCompany(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = readCompany(fd);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const exists = await prisma.company.findUnique({ where: { name: parsed.data.name } });
  if (exists) return { errors: { name: ["Já existe uma empresa com esse nome"] } };

  const company = await prisma.company.create({ data: parsed.data });
  revalidatePath("/empresas");

  if (str(fd, "intent") === "job") redirect(`/vagas/nova?companyId=${company.id}`);
  redirect(`/empresas/${company.id}`);
}

export async function updateCompany(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const parsed = readCompany(fd);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const clash = await prisma.company.findFirst({ where: { name: parsed.data.name, NOT: { id } } });
  if (clash) return { errors: { name: ["Já existe uma empresa com esse nome"] } };

  await prisma.company.update({
    where: { id },
    data: { ...parsed.data, linkedinUrl: parsed.data.linkedinUrl ?? null },
  });
  revalidatePath(`/empresas/${id}`);
  revalidatePath("/empresas");
  return { ok: true, message: "Empresa atualizada" };
}

export async function deleteCompany(id: string) {
  await prisma.company.delete({ where: { id } });
  revalidatePath("/empresas");
  revalidatePath("/");
  redirect("/empresas");
}
