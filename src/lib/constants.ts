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

/** Temperatura do relacionamento com um recrutador. */
export const RELATIONSHIPS = [
  { value: "COLD", label: "Fria", color: "sky", hint: "conexão feita, pouca troca" },
  { value: "WARM", label: "Morna", color: "amber", hint: "já conversaram, porta aberta" },
  { value: "HOT", label: "Quente", color: "rose", hint: "lembra de você, indica, responde rápido" },
] as const;
export const RELATIONSHIP_VALUES = RELATIONSHIPS.map((r) => r.value) as [string, ...string[]];
export function relationshipInfo(value: string) {
  return RELATIONSHIPS.find((r) => r.value === value) ?? RELATIONSHIPS[0];
}

/** Canais de contato sugeridos (o campo aceita texto livre). */
export const CHANNELS = ["LinkedIn", "E-mail", "WhatsApp", "Telefone", "Entrevista", "Outro"] as const;

/** Sentido da interação: eu escrevi (OUT) ou recebi (IN). */
export const DIRECTIONS = [
  { value: "OUT", label: "Enviei" },
  { value: "IN", label: "Recebi" },
] as const;
export const DIRECTION_VALUES = DIRECTIONS.map((d) => d.value) as [string, ...string[]];
