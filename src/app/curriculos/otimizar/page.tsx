import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCatalog, jobInclude } from "@/lib/queries";
import { CvOptimizer } from "@/components/cv/CvOptimizer";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Otimizar currículo" };
export const dynamic = "force-dynamic";

type SP = Promise<{ jobId?: string }>;

/** A otimização é sempre feita sobre o currículo ATIVO + a vaga escolhida. */
export default async function OptimizeCvPage({ searchParams }: { searchParams: SP }) {
  const { jobId } = await searchParams;
  const [jobs, resume, catalog] = await Promise.all([
    prisma.job.findMany({ include: jobInclude, orderBy: { appliedAt: "desc" } }),
    prisma.resume.findFirst({ where: { isActive: true } }),
    getCatalog(),
  ]);

  const job = jobs.find((j) => j.id === jobId);

  if (!resume) {
    return (
      <>
        <PageHeader title="Otimizar currículo" back={{ href: "/curriculos", label: "Currículos" }} />
        <EmptyState title="Nenhum currículo ativo" action={<Link href="/curriculos" className="btn-primary">Ir para Currículos</Link>}>
          Envie um currículo ou marque uma versão como ativa: a otimização sempre parte do currículo ativo.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Otimizar currículo para uma vaga"
        subtitle="Gera uma nova versão a partir do seu currículo, reorganizada e com destaque para o que a vaga pede. Nada é inventado: habilidades ausentes só entram se você confirmar."
        back={job ? { href: `/vagas/${job.id}`, label: job.title } : { href: "/curriculos", label: "Currículos" }}
      />

      <form method="get" className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <select name="jobId" defaultValue={job?.id ?? ""} className="input min-w-64 flex-1" required>
          <option value="" disabled>Escolha a vaga…</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.company.name} · {j.title}</option>)}
        </select>
        <button className="btn-primary">Carregar</button>
        <span className="w-full text-xs text-slate-500">
          Currículo base: <strong>{resume.name}</strong> (ativo). Para usar outra versão, marque-a como ativa em <Link href="/curriculos" className="link">Currículos</Link>.
        </span>
      </form>

      {job ? (
        <CvOptimizer
          key={`${job.id}-${resume.id}-${resume.updatedAt.getTime()}`}
          resume={{ id: resume.id, name: resume.name, text: resume.text }}
          jobId={job.id}
          jobLabel={`${job.title} – ${job.company.name}`}
          job={{
            title: job.title,
            description: job.description,
            status: job.status,
            feedback: job.feedback,
            companyName: job.company.name,
            skills: job.skills.map((s) => ({ required: s.required, skill: s.skill })),
          }}
          catalog={catalog}
        />
      ) : (
        <EmptyState title="Escolha uma vaga acima">O currículo base é o ativo, mas você pode trocar por outra versão.</EmptyState>
      )}
    </>
  );
}
