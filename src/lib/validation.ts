import { z } from "zod";
import { DIRECTION_VALUES, RELATIONSHIP_VALUES, STATUS_VALUES } from "./constants";

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .pipe(z.url({ message: "URL inválida" }).optional());

const optionalText = z
  .string()
  .trim()
  .transform((v) => v || null)
  .nullable();

const optionalEmail = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .pipe(z.email({ message: "E-mail inválido" }).optional());

/** "YYYY-MM-DD" opcional → Date ao meio-dia local (ou null). */
const optionalDay = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida")
  .transform((v) => (v ? new Date(`${v}T12:00:00`) : null));

export const recruiterSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome"),
  role: optionalText,
  linkedinUrl: optionalUrl,
  email: optionalEmail,
  phone: optionalText,
  relationship: z.enum(RELATIONSHIP_VALUES),
  nextFollowUp: optionalDay,
  notes: optionalText,
  companyId: optionalText,
});

export const interactionSchema = z.object({
  occurredAt: z
    .string()
    .min(1, "Informe a data/hora")
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Data inválida"),
  channel: z.string().trim().min(1, "Informe o canal"),
  direction: z.enum(DIRECTION_VALUES),
  summary: z.string().trim().min(2, "Descreva o contato"),
  jobId: optionalText,
  relationship: z.enum(RELATIONSHIP_VALUES),
  nextFollowUp: optionalDay,
});

export const companySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa"),
  linkedinUrl: optionalUrl,
  notes: optionalText,
});

export const jobSkillInput = z.object({ skillId: z.string().min(1), required: z.boolean() });
export const newSkillInput = z.object({
  name: z.string().trim().min(1),
  categoryId: z.string().min(1),
  required: z.boolean(),
});

export const jobSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da vaga"),
  status: z.enum(STATUS_VALUES),
  platform: z.string().trim().min(1, "Informe a plataforma"),
  url: optionalUrl,
  description: z.string().trim().min(10, "Cole a descrição completa da vaga"),
  appliedAt: z
    .string()
    .min(1, "Informe a data/hora")
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Data inválida"),
  personalNotes: optionalText,
  feedback: optionalText,
  skills: z.array(jobSkillInput),
  newSkills: z.array(newSkillInput),
});

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
};

export function parseJsonArray(value: FormDataEntryValue | null): unknown[] {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};
