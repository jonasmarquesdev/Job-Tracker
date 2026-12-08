import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getActiveResume, getCatalog, jobInclude } from "@/lib/queries";
import { scoreJobs } from "@/lib/analysis";
import { JOB_STATUSES, statusInfo } from "@/lib/constants";
import { formatDateTime, pct } from "@/lib/format";
import { BarRow, Card, EmptyState, PageHeader, ScorePill, StatCard, StatusBadge } from "@/components/ui";
import { FollowUpBadge, RelationshipBadge } from "@/components/recruiters";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [jobs, resume, catalog, companyCount, followUps] = await Promise.all([
    prisma.job.findMany({ include: jobInclude, orderBy: { appliedAt: "desc" } }),
    getActiveResume(),
    getCatalog(),
    prisma.company.count(),
    // follow-ups atrasados ou nos próximos 7 dias
    prisma.recruiter.findMany({
      where: { nextFollowUp: { lte: new Date(new Date().setHours(23, 59, 59, 999) + 7 * 86_400_000) } },
      include: { company: { select: { name: true } } },
      orderBy: { nextFollowUp: "asc" },
    }),
  ]);

  if (jobs.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState
          title="Nenhuma candidatura ainda"
          action={<Link href="/empresas/nova" className="btn-primary">Cadastrar empresa e vaga</Link>}
        >
          Comece cadastrando uma empresa e a vaga para a qual você se candidatou. Depois envie seu currículo em PDF para ver a análise de aderência.
        </EmptyState>
      </>
    );
  }

  const total = jobs.length;
  const now = Date.now();
  const last30 = jobs.filter((j) => now - j.appliedAt.getTime() < 30 * 86_400_000).length;
  const outcomeCount = (o: string) => jobs.filter((j) => statusInfo(j.status).outcome === o).length;
  const advanced = outcomeCount("advanced") + outcomeCount("approved");
  const active = outcomeCount("pending") + outcomeCount("advanced");

  const byStatus = JOB_STATUSES.map((s) => ({ ...s, count: jobs.filter((j) => j.status === s.value).length }));

  // Tecnologias mais exigidas
  const skillCount = new Map<string, { name: string; color: string; total: number; required: number }>();
  const catCount = new Map<string, { name: string; color: string; total: number }>();
  for (const job of jobs) {
    for (const js of job.skills) {
      const s = skillCount.get(js.skillId) ?? { name: js.skill.name, color: js.skill.category.color, total: 0, required: 0 };
      s.total++;
      if (js.required) s.required++;
      skillCount.set(js.skillId, s);
      const c = catCount.get(js.skill.categoryId) ?? { name: js.skill.category.name, color: js.skill.category.color, total: 0 };
      c.total++;
      catCount.set(js.skill.categoryId, c);
    }
  }
  const topSkills = [...skillCount.values()].sort((a, b) => b.total - a.total).slice(0, 12);
  const categories = [...catCount.values()].sort((a, b) => b.total - a.total);

  const platforms = new Map<string, number>();
  for (const j of jobs) platforms.set(j.platform, (platforms.get(j.platform) ?? 0) + 1);
  const topPlatforms = [...platforms.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Aderência média por status (cruzamento currículo × resultado)
  const scores = scoreJobs(jobs, resume?.text, catalog);
  const avgScore = scores.size ? Math.round([...scores.values()].reduce((s, v) => s + v.score, 0) / scores.size) : null;
  const scoreByStatus = JOB_STATUSES.map((s) => {
    const list = jobs.filter((j) => j.status === s.value && scores.has(j.id)).map((j) => scores.get(j.id)!.score);
    return { ...s, avg: list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null, n: list.length };
  }).filter((s) => s.avg !== null);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={resume ? <>Aderência calculada com o currículo <Link href="/curriculos" className="link">{resume.name}</Link></> : <>Envie um <Link href="/curriculos" className="link">currículo em PDF</Link> para ver os scores de aderência.</>}
        actions={<Link href="/vagas/nova" className="btn-primary">+ Nova candidatura</Link>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Candidaturas" value={total} hint={`${companyCount} empresa(s)`} />
        <StatCard label="Últimos 30 dias" value={last30} />
        <StatCard label="Em andamento" value={active} hint={`${pct(active, total)}% do total`} />
        <StatCard label="Taxa de avanço" value={`${pct(advanced, total)}%`} hint="entrevista, teste ou aprovado" />
        <StatCard label="Aderência média" value={avgScore === null ? "—" : `${avgScore}%`} hint={resume ? "currículo ativo" : "sem currículo"} />
      </div>

      {followUps.length > 0 && (
        <Card title="Contatos para retomar" className="mt-6" actions={<Link href="/recrutadores" className="link text-sm">Recrutadores →</Link>}>
          <ul className="-my-2 divide-y divide-slate-100">
            {followUps.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <Link href={`/recrutadores/${r.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{r.name}</Link>
                  <div className="text-xs text-slate-500">{r.company?.name ?? "Sem empresa"}{r.role && ` · ${r.role}`}</div>
                </div>
                <div className="flex items-center gap-2">
                  <RelationshipBadge value={r.relationship} />
                  <FollowUpBadge date={r.nextFollowUp} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Candidaturas por status">
          <div className="space-y-2.5">
            {byStatus.map((s) => (
              <Link key={s.value} href={`/vagas?status=${s.value}`} className="block rounded hover:bg-slate-50">
                <BarRow label={s.label} value={s.count} max={total} color={s.color} suffix={` · ${pct(s.count, total)}%`} />
              </Link>
            ))}
          </div>
        </Card>

        <Card title="Tecnologias mais exigidas" actions={<span className="text-xs text-slate-500">nº de vagas</span>}>
          {topSkills.length === 0 ? (
            <p className="text-sm text-slate-500">Indexe habilidades nas vagas para ver este ranking.</p>
          ) : (
            <div className="space-y-2.5">
              {topSkills.map((s) => (
                <BarRow key={s.name} label={s.name} value={s.total} max={topSkills[0].total} color={s.color} />
              ))}
            </div>
          )}
        </Card>

        <Card title="Demanda por categoria">
          <div className="space-y-2.5">
            {categories.map((c) => <BarRow key={c.name} label={c.name} value={c.total} max={categories[0].total} color={c.color} />)}
            {categories.length === 0 && <p className="text-sm text-slate-500">Sem dados.</p>}
          </div>
        </Card>

        <div className="grid gap-6">
          <Card title="Plataformas">
            <div className="space-y-2.5">
              {topPlatforms.map(([name, n]) => <BarRow key={name} label={name} value={n} max={topPlatforms[0][1]} color="slate" />)}
            </div>
          </Card>
          {scoreByStatus.length > 0 && (
            <Card title="Aderência média por status">
              <p className="mb-3 text-xs text-slate-500">Compare se as vagas em que você avança têm aderência maior que as reprovadas.</p>
              <div className="space-y-2.5">
                {scoreByStatus.map((s) => <BarRow key={s.value} label={`${s.label} (${s.n})`} value={s.avg!} max={100} color={s.color} suffix="%" />)}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Card title="Candidaturas recentes" className="mt-6" actions={<Link href="/vagas" className="link text-sm">Ver todas →</Link>}>
        <ul className="-my-2 divide-y divide-slate-100">
          {jobs.slice(0, 6).map((j) => {
            const sc = scores.get(j.id);
            return (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <Link href={`/vagas/${j.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{j.title}</Link>
                  <div className="text-xs text-slate-500">{j.company.name} · {j.platform} · {formatDateTime(j.appliedAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  {sc && <ScorePill score={sc.score} tone={sc.tone} />}
                  <StatusBadge status={j.status} />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
