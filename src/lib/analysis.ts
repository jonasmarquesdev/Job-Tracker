import "server-only";
import { analyzeMatch, type CatalogSkill, type MatchResult } from "./matching";
import type { JobWithRelations } from "./queries";

export function analyzeJob(job: JobWithRelations, resumeText: string, catalog: CatalogSkill[]): MatchResult {
  return analyzeMatch({
    job: {
      title: job.title,
      description: job.description,
      status: job.status,
      feedback: job.feedback,
      companyName: job.company.name,
      skills: job.skills.map((s) => ({ required: s.required, skill: s.skill })),
    },
    resumeText,
    catalog,
  });
}

/** Score de várias vagas contra um currículo (listagens/dashboard). */
export function scoreJobs(jobs: JobWithRelations[], resumeText: string | undefined, catalog: CatalogSkill[]) {
  const map = new Map<string, { score: number; tone: string; label: string }>();
  if (!resumeText) return map;
  for (const job of jobs) {
    const r = analyzeJob(job, resumeText, catalog);
    map.set(job.id, { score: r.score, tone: r.level.tone, label: r.level.label });
  }
  return map;
}
