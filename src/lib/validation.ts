import { z } from "zod";
import { STATUS_VALUES } from "./constants";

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
