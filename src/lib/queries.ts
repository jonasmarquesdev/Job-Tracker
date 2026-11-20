import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { CatalogSkill } from "./matching";

/** Include padrão de vaga com empresa e skills/categorias. */
export const jobInclude = {
  company: true,
  skills: { include: { skill: { include: { category: true } } } },
} satisfies Prisma.JobInclude;

export type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

export async function getCatalog(): Promise<CatalogSkill[]> {
  return prisma.skill.findMany({
    include: { category: true },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });
}

export async function getCategoriesWithSkills() {
  return prisma.skillCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { skills: { orderBy: { name: "asc" }, include: { _count: { select: { jobs: true } } } } },
  });
}

export async function getActiveResume() {
  return (
    (await prisma.resume.findFirst({ where: { isActive: true } })) ??
    (await prisma.resume.findFirst({ orderBy: { createdAt: "desc" } }))
  );
}

export interface JobFilters {
  q?: string;
  status?: string;
  companyId?: string;
  categoryId?: string;
  skillId?: string;
  sort?: string;
}

export async function findJobs(f: JobFilters) {
  const where: Prisma.JobWhereInput = {
    AND: [
      f.q
        ? {
            OR: [
              { title: { contains: f.q } },
              { description: { contains: f.q } },
              { company: { name: { contains: f.q } } },
            ],
          }
        : {},
      f.status ? { status: f.status } : {},
      f.companyId ? { companyId: f.companyId } : {},
      f.skillId ? { skills: { some: { skillId: f.skillId } } } : {},
      f.categoryId ? { skills: { some: { skill: { categoryId: f.categoryId } } } } : {},
    ],
  };
  const orderBy: Prisma.JobOrderByWithRelationInput =
    f.sort === "oldest" ? { appliedAt: "asc" } : f.sort === "title" ? { title: "asc" } : { appliedAt: "desc" };
  return prisma.job.findMany({ where, include: jobInclude, orderBy });
}
