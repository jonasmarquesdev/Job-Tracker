import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { findJobs, getActiveResume, getCatalog, type JobFilters } from "@/lib/queries";
import { scoreJobs } from "@/lib/analysis";
import { JOB_STATUSES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { Badge, EmptyState, PageHeader, ScorePill, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Candidaturas" };
export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const filters: JobFilters = {
    q: one(sp.q),
    status: one(sp.status),
    companyId: one(sp.companyId),
    categoryId: one(sp.categoryId),
    skillId: one(sp.skillId),
    sort: one(sp.sort),
  };

  const [jobs, companies, categories, catalog, resume] = await Promise.all([
    findJobs(filters),
    prisma.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.skillCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    getCatalog(),
    getActiveResume(),
  ]);
  const scores = scoreJobs(jobs, resume?.text, catalog);
  const sorted = filters.sort === "score" ? [...jobs].sort((a, b) => (scores.get(b.id)?.score ?? 0) - (scores.get(a.id)?.score ?? 0)) : jobs;
  const hasFilters = Object.entries(filters).some(([k, v]) => v && k !== "sort");

  return (
    <>
      <PageHeader
        title="Candidaturas"
        subtitle={`${jobs.length} resultado(s)`}
        actions={<Link href="/vagas/nova" className="btn-primary">+ Nova candidatura</Link>}
      />

      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" method="get">
        <input name="q" defaultValue={filters.q} placeholder="Buscar título, empresa, descrição…" className="input lg:col-span-2" />
        <select name="status" defaultValue={filters.status ?? ""} className="input">
          <option value="">Todos os status</option>
          {JOB_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select name="companyId" defaultValue={filters.companyId ?? ""} className="input">
          <option value="">Todas as empresas</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="categoryId" defaultValue={filters.categoryId ?? ""} className="input">
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="skillId" defaultValue={filters.skillId ?? ""} className="input">
          <option value="">Todas as tecnologias</option>
          {categories.map((c) => (
            <optgroup key={c.id} label={c.name}>
              {catalog.filter((s) => s.category.id === c.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </optgroup>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
          <select name="sort" defaultValue={filters.sort ?? ""} className="input w-auto">
            <option value="">Mais recentes</option>
            <option value="oldest">Mais antigas</option>
            <option value="title">Título (A–Z)</option>
            {resume && <option value="score">Maior aderência</option>}
          </select>
          <button className="btn-primary">Filtrar</button>
          {hasFilters && <Link href="/vagas" className="btn-ghost">Limpar filtros</Link>}
        </div>
      </form>

      {sorted.length === 0 ? (
        <EmptyState title={hasFilters ? "Nenhuma candidatura com esses filtros" : "Nenhuma candidatura cadastrada"}
          action={!hasFilters && <Link href="/vagas/nova" className="btn-primary">Cadastrar candidatura</Link>} />
      ) : (
        <ul className="space-y-3">
          {sorted.map((j) => {
            const sc = scores.get(j.id);
            return (
              <li key={j.id} className="card p-4 transition hover:border-indigo-200">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/vagas/${j.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{j.title}</Link>
                    <div className="mt-0.5 text-sm text-slate-500">
                      <Link href={`/empresas/${j.companyId}`} className="hover:underline">{j.company.name}</Link> · {j.platform} · {formatDateTime(j.appliedAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {sc && <span title={`Aderência ${sc.label}`}><ScorePill score={sc.score} tone={sc.tone} /></span>}
                    <StatusBadge status={j.status} />
                  </div>
                </div>
                {j.skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[...j.skills].sort((a, b) => Number(b.required) - Number(a.required)).slice(0, 8).map((s) => (
                      <Link key={s.skillId} href={`/vagas?skillId=${s.skillId}`}>
                        <Badge color={s.skill.category.color} className={s.required ? "" : "opacity-70"}>{s.skill.name}</Badge>
                      </Link>
                    ))}
                    {j.skills.length > 8 && <span className="text-xs text-slate-400">+{j.skills.length - 8}</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
