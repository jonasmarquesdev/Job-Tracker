"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { companySchema, jobSchema, parseJsonArray, str, type FormState } from "@/lib/validation";
import { STATUS_VALUES } from "@/lib/constants";

function readJob(fd: FormData) {
  return jobSchema.safeParse({
    title: str(fd, "title"),
    status: str(fd, "status"),
    platform: str(fd, "platform"),
    url: str(fd, "url"),
    description: str(fd, "description"),
    appliedAt: str(fd, "appliedAt"),
    personalNotes: str(fd, "personalNotes"),
    feedback: str(fd, "feedback"),
    skills: parseJsonArray(fd.get("skills")),
    newSkills: parseJsonArray(fd.get("newSkills")),
  });
}

type CompanyResult = { id: string } | { errors: FormState["errors"] };

/** Resolve a empresa: existente (companyId) ou nova, criada no mesmo fluxo. */
async function resolveCompany(fd: FormData, persist: boolean): Promise<CompanyResult> {
  if (str(fd, "companyMode") === "new") {
    const parsed = companySchema.safeParse({
      name: str(fd, "companyName"),
      linkedinUrl: str(fd, "companyLinkedin"),
      notes: "",
    });
    if (!parsed.success) {
      const e = z.flattenError(parsed.error).fieldErrors;
      return { errors: { companyName: e.name, companyLinkedin: e.linkedinUrl } };
    }
    if (!persist) return { id: "" };
    const company = await prisma.company.upsert({
      where: { name: parsed.data.name },
      update: {},
      create: parsed.data,
    });
    return { id: company.id };
  }
  const companyId = str(fd, "companyId");
  if (!companyId) return { errors: { companyId: ["Selecione ou cadastre uma empresa"] } };
  return { id: companyId };
}

/** Converte skills selecionadas + novas skills criadas inline em registros JobSkill. */
async function resolveSkills(data: z.infer<typeof jobSchema>) {
  const result = new Map<string, boolean>();
  for (const s of data.skills) result.set(s.skillId, s.required);
  for (const ns of data.newSkills) {
    const skill = await prisma.skill.upsert({
      where: { name: ns.name },
      update: {},
      create: { name: ns.name, categoryId: ns.categoryId },
    });
    result.set(skill.id, ns.required);
  }
  return [...result.entries()].map(([skillId, required]) => ({ skillId, required }));
}

/** Valida tudo antes de gravar qualquer coisa (evita criar empresa órfã se a vaga for inválida). */
async function validate(fd: FormData) {
  const parsed = readJob(fd);
  const companyCheck = await resolveCompany(fd, false);
  const errors = {
    ...("errors" in companyCheck ? companyCheck.errors : {}),
    ...(parsed.success ? {} : z.flattenError(parsed.error).fieldErrors),
  };
  if (!parsed.success || "errors" in companyCheck) return { errors } as const;
  const company = (await resolveCompany(fd, true)) as { id: string };
  return { data: parsed.data, companyId: company.id } as const;
}

export async function createJob(_: FormState, fd: FormData): Promise<FormState> {
  const v = await validate(fd);
  if ("errors" in v) return { errors: v.errors, message: "Verifique os campos destacados" };

  const { skills: _s, newSkills: _n, ...data } = v.data;
  const skills = await resolveSkills(v.data);
  const job = await prisma.job.create({
    data: { ...data, companyId: v.companyId, skills: { create: skills } },
  });

  revalidatePath("/", "layout");
  redirect(`/vagas/${job.id}`);
}

export async function updateJob(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const v = await validate(fd);
  if ("errors" in v) return { errors: v.errors, message: "Verifique os campos destacados" };

  const { skills: _s, newSkills: _n, ...data } = v.data;
  const skills = await resolveSkills(v.data);
  await prisma.$transaction([
    prisma.jobSkill.deleteMany({ where: { jobId: id } }),
    prisma.job.update({
      where: { id },
      data: { ...data, url: data.url ?? null, companyId: v.companyId, skills: { create: skills } },
    }),
  ]);

  revalidatePath("/", "layout");
  redirect(`/vagas/${id}`);
}

export async function updateJobStatus(id: string, fd: FormData) {
  const status = z.enum(STATUS_VALUES).parse(str(fd, "status"));
  await prisma.job.update({ where: { id }, data: { status } });
  revalidatePath("/", "layout");
}

export async function updateJobNotes(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await prisma.job.update({
    where: { id },
    data: {
      personalNotes: str(fd, "personalNotes").trim() || null,
      feedback: str(fd, "feedback").trim() || null,
    },
  });
  revalidatePath(`/vagas/${id}`);
  return { ok: true, message: "Anotações salvas" };
}

export async function deleteJob(id: string) {
  await prisma.job.delete({ where: { id } });
  revalidatePath("/", "layout");
  redirect("/vagas");
}
