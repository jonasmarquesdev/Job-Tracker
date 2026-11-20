import type { StatusOutcome } from "@/lib/constants";

export interface CatalogSkill {
  id: string;
  name: string;
  aliases: string;
  category: { id: string; name: string; color: string };
}

export interface MatchInput {
  job: {
    title: string;
    description: string;
    status: string;
    feedback?: string | null;
    /** usado para não tratar o nome/sigla da empresa como palavra-chave */
    companyName?: string | null;
    skills: { required: boolean; skill: CatalogSkill }[];
  };
  resumeText: string;
  /** Catálogo completo, usado para detectar tecnologias citadas na descrição e não indexadas. */
  catalog: CatalogSkill[];
}

export interface SkillMatch {
  skill: CatalogSkill;
  /** indexed = cadastrada na vaga · detected = encontrada na descrição */
  source: "indexed" | "detected";
  required: boolean;
  weight: number;
  jobMentions: number;
  resumeMentions: number;
  strength: "strong" | "weak" | "missing";
}

export interface KeywordResult {
  term: string;
  jobCount: number;
  resumeCount: number;
  inResume: boolean;
}

export interface RequirementCheck {
  key: "seniority" | "years" | "english" | "education";
  label: string;
  expected: string;
  found: string;
  /** null = não foi possível confirmar */
  met: boolean | null;
}

export interface Finding {
  severity: "alta" | "media" | "baixa" | "positivo";
  title: string;
  detail: string;
}

export interface MatchResult {
  score: number;
  level: { label: string; tone: string };
  breakdown: { skills: number | null; keywords: number | null; requirements: number | null };
  skills: SkillMatch[];
  byCategory: { name: string; color: string; total: number; matched: number }[];
  keywords: KeywordResult[];
  requirements: RequirementCheck[];
  outcome: StatusOutcome;
  gaps: Finding[];
  hypotheses: Finding[];
  suggestions: string[];
  headline: string;
}
