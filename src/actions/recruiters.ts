"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { interactionSchema, recruiterSchema, str, type FormState } from "@/lib/validation";

function readRecruiter(fd: FormData) {
  return recruiterSchema.safeParse({
    name: str(fd, "name"),
    role: str(fd, "role"),
    linkedinUrl: str(fd, "linkedinUrl"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    relationship: str(fd, "relationship"),
    nextFollowUp: str(fd, "nextFollowUp"),
    notes: str(fd, "notes"),
    companyId: str(fd, "companyId"),
  });
}

const toData = (d: z.infer<typeof recruiterSchema>) => ({
  ...d,
  linkedinUrl: d.linkedinUrl ?? null,
  email: d.email ?? null,
});

/** Dashboard, vagas e empresas mostram recrutadores: revalida tudo como as demais actions. */
const refresh = () => revalidatePath("/", "layout");

export async function createRecruiter(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = readRecruiter(fd);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, message: "Verifique os campos destacados" };

  const recruiter = await prisma.recruiter.create({ data: toData(parsed.data) });
  refresh();
  redirect(`/recrutadores/${recruiter.id}`);
}

export async function updateRecruiter(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const parsed = readRecruiter(fd);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, message: "Verifique os campos destacados" };

  await prisma.recruiter.update({ where: { id }, data: toData(parsed.data) });
  refresh();
  return { ok: true, message: "Contato atualizado" };
}

export async function deleteRecruiter(id: string) {
  await prisma.recruiter.delete({ where: { id } });
  refresh();
  redirect("/recrutadores");
}

/**
 * Registra uma interação e, no mesmo passo, atualiza a temperatura da relação
 * e o próximo follow-up do contato (data vazia = nada agendado).
 */
export async function addInteraction(recruiterId: string, _: FormState, fd: FormData): Promise<FormState> {
  const parsed = interactionSchema.safeParse({
    occurredAt: str(fd, "occurredAt"),
    channel: str(fd, "channel"),
    direction: str(fd, "direction"),
    summary: str(fd, "summary"),
    jobId: str(fd, "jobId"),
    relationship: str(fd, "relationship"),
    nextFollowUp: str(fd, "nextFollowUp"),
  });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, message: "Verifique os campos destacados" };

  const { relationship, nextFollowUp, ...interaction } = parsed.data;
  await prisma.recruiter.update({
    where: { id: recruiterId },
    data: { relationship, nextFollowUp, interactions: { create: interaction } },
  });
  refresh();
  return { ok: true, message: "Contato registrado" };
}

export async function deleteInteraction(id: string) {
  await prisma.recruiterInteraction.delete({ where: { id } });
  refresh();
}
