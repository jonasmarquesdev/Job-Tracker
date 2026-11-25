import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { CvAiWizard } from "@/components/cv/CvAiWizard";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "CV com IA" };
export const dynamic = "force-dynamic";

export default async function CvAiPage() {
  const [resume, jobs] = await Promise.all([
    prisma.resume.findFirst({ where: { isActive: true }, select: { name: true } }),
    prisma.job.findMany({
      select: { id: true, title: true, description: true, company: { select: { name: true } } },
      orderBy: { appliedAt: "desc" },
    }),
  ]);

  const header = (
    <PageHeader
      title="CV com IA para uma vaga"
      subtitle="A IA te entrevista, faz a triagem de recrutador, aponta o que a vaga pede e seu CV não mostra, reescreve tudo no formato verbo + o que fez + resultado e revisa se nada foi inventado."
    />
  );

  if (!resume) {
    return (
      <>
        {header}
        <EmptyState title="Nenhum currículo ativo" action={<Link href="/curriculos" className="btn-primary">Ir para Currículos</Link>}>
          Envie um currículo ou marque uma versão como ativa: o CV com IA sempre parte do currículo ativo.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {header}
      <CvAiWizard
        resumeName={resume.name}
        jobs={jobs.map((j) => ({ id: j.id, title: j.title, company: j.company.name, description: j.description }))}
      />
    </>
  );
}
