import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCatalog, jobInclude } from "@/lib/queries";
import { analyzeJob } from "@/lib/analysis";
import { JOB_STATUSES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { deleteJob, updateJobNotes, updateJobStatus } from "@/actions/jobs";
import { AutoSubmitSelect, ConfirmButton } from "@/components/buttons";
import { Badge, Card, EmptyState, PageHeader, ScorePill } from "@/components/ui";
import { AnalysisView } from "@/components/analysis/AnalysisView";
import { NotesForm } from "@/components/forms/NotesForm";
import { RelationshipBadge } from "@/components/recruiters";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ resume?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const job = await prisma.job.findUnique({ where: { id }, select: { title: true } });
  return { title: job?.title ?? "Vaga" };
}

export default async function JobDetailPage({ params, searchParams }: Props) {
  const [{ id }, { resume: resumeParam }] = await Promise.all([params, searchParams]);
  const [job, resumes, catalog, recruiters] = await Promise.all([
    prisma.job.findUnique({ where: { id }, include: jobInclude }),
    prisma.resume.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] }),
    getCatalog(),
    // quem falou sobre esta vaga + recrutadores da mesma empresa
    prisma.recruiter.findMany({
      where: { OR: [{ interactions: { some: { jobId: id } } }, { company: { jobs: { some: { id } } } }] },
      include: { _count: { select: { interactions: { where: { jobId: id } } } } },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!job) notFound();

  const resume = resumes.find((r) => r.id === resumeParam) ?? resumes.find((r) => r.isActive) ?? resumes[0];
  const analysis = resume ? analyzeJob(job, resume.text, catalog) : null;
  const comparison = resumes.length > 1 ? resumes.map((r) => ({ r, a: analyzeJob(job, r.text, catalog) })) : [];

  const required = job.skills.filter((s) => s.required);
  const desirable = job.skills.filter((s) => !s.required);

  return (
    <>
      <PageHeader
        back={{ href: "/vagas", label: "Candidaturas" }}
        title={job.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/empresas/${job.companyId}`} className="link font-medium">{job.company.name}</Link>
            <span>·</span><span>{job.platform}</span>
            <span>·</span><span>{formatDateTime(job.appliedAt)}</span>
            {job.url && (<><span>·</span><a href={job.url} target="_blank" rel="noreferrer" className="link">Abrir vaga ↗</a></>)}
          </span>
        }
        actions={
          <>
            <form action={updateJobStatus.bind(null, job.id)}>
              <AutoSubmitSelect name="status" defaultValue={job.status} className="input w-auto py-1.5 font-medium" aria-label="Status">
                {JOB_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </AutoSubmitSelect>
            </form>
            <Link href={`/curriculos/otimizar?jobId=${job.id}`} className="btn-secondary">✨ Gerar CV otimizado</Link>
            <Link href={`/vagas/${job.id}/editar`} className="btn-secondary">Editar</Link>
            <form action={deleteJob.bind(null, job.id)}>
              <ConfirmButton message="Excluir esta candidatura?">Excluir</ConfirmButton>
            </form>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* -------- Análise -------- */}
          {!resume || !analysis ? (
            <EmptyState title="Sem currículo para comparar" action={<Link href="/curriculos" className="btn-primary">Enviar currículo (PDF)</Link>}>
              Envie seu currículo em PDF para calcular o score de aderência, os gaps e o diagnóstico desta candidatura.
            </EmptyState>
          ) : (
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Análise da candidatura</h2>
                {resumes.length > 1 && (
                  <div className="flex flex-wrap gap-1 text-xs">
                    {resumes.map((r) => (
                      <Link key={r.id} href={`/vagas/${job.id}?resume=${r.id}`} scroll={false}
                        className={`rounded-full px-2.5 py-1 font-medium ring-1 ring-inset ${r.id === resume.id ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}>
                        {r.name}{r.isActive ? " ★" : ""}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              <AnalysisView analysis={analysis} resumeName={resume.name} />
            </section>
          )}

          <Card title="Descrição da vaga">
            <details>
              <summary className="cursor-pointer text-sm text-indigo-700 select-none">Mostrar descrição completa</summary>
              <div className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-700">{job.description}</div>
            </details>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Habilidades indexadas" actions={<Link href={`/vagas/${job.id}/editar`} className="link text-xs">Editar</Link>}>
            {job.skills.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma habilidade indexada. Use “Detectar na descrição” na edição.</p>
            ) : (
              <div className="space-y-3">
                {[{ label: "Obrigatórias", list: required }, { label: "Desejáveis", list: desirable }].map(
                  (g) => g.list.length > 0 && (
                    <div key={g.label}>
                      <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">{g.label}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {g.list.map((s) => (
                          <Link key={s.skillId} href={`/vagas?skillId=${s.skillId}`}><Badge color={s.skill.category.color}>{s.skill.name}</Badge></Link>
                        ))}
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </Card>

          <Card title="Anotações e feedback">
            <NotesForm action={updateJobNotes.bind(null, job.id)} personalNotes={job.personalNotes} feedback={job.feedback} />
          </Card>

          <Card title="Recrutadores" actions={<Link href={`/recrutadores/novo?companyId=${job.companyId}`} className="link text-xs">+ Contato</Link>}>
            {recruiters.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum contato de RH ligado a esta vaga ou empresa.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {recruiters.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <Link href={`/recrutadores/${r.id}`} className="truncate font-medium hover:text-indigo-700">{r.name}</Link>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                      {r._count.interactions > 0 && `${r._count.interactions} msg`}
                      <RelationshipBadge value={r.relationship} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {comparison.length > 0 && (
            <Card title="Comparar currículos">
              <ul className="space-y-2 text-sm">
                {comparison.sort((a, b) => b.a.score - a.a.score).map(({ r, a }) => (
                  <li key={r.id} className="flex items-center justify-between gap-2">
                    <Link href={`/vagas/${job.id}?resume=${r.id}`} scroll={false} className="truncate hover:text-indigo-700">{r.name}{r.isActive ? " ★" : ""}</Link>
                    <ScorePill score={a.score} tone={a.level.tone} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}
