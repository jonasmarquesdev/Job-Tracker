/** Status possíveis de uma candidatura (persistidos como string no SQLite). */
export const JOB_STATUSES = [
  { value: "APPLIED", label: "Candidatado", color: "sky", outcome: "pending" },
  { value: "IN_REVIEW", label: "Em análise", color: "indigo", outcome: "pending" },
  { value: "TECH_INTERVIEW", label: "Entrevista técnica", color: "violet", outcome: "advanced" },
  { value: "PRACTICAL_TEST", label: "Teste prático", color: "amber", outcome: "advanced" },
  { value: "APPROVED", label: "Aprovado", color: "emerald", outcome: "approved" },
  { value: "REJECTED", label: "Reprovado / Sem retorno", color: "rose", outcome: "rejected" },
  { value: "CLOSED", label: "Encerrada", color: "slate", outcome: "closed" },
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number]["value"];
export type StatusOutcome = (typeof JOB_STATUSES)[number]["outcome"];

export const STATUS_VALUES = JOB_STATUSES.map((s) => s.value) as [JobStatus, ...JobStatus[]];

export function statusInfo(value: string) {
  return JOB_STATUSES.find((s) => s.value === value) ?? JOB_STATUSES[0];
}

/** Plataformas sugeridas (o campo aceita texto livre). */
export const PLATFORMS = [
  "LinkedIn",
  "Gupy",
  "Site da empresa",
  "Indeed",
  "Glassdoor",
  "Programathor",
  "Vagas.com",
  "Catho",
  "Indicação",
  "E-mail / Recrutador",
  "Outro",
] as const;

/** Cores Tailwind disponíveis para categorias. */
export const CATEGORY_COLORS = [
  "slate", "sky", "indigo", "violet", "emerald", "amber", "rose", "teal", "orange", "fuchsia",
] as const;
