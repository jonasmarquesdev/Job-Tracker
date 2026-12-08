import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DIRECTIONS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { addInteraction, deleteInteraction, deleteRecruiter, updateRecruiter } from "@/actions/recruiters";
import { ConfirmButton } from "@/components/buttons";
import { InteractionForm } from "@/components/forms/InteractionForm";
import { RecruiterForm } from "@/components/forms/RecruiterForm";
import { Card, PageHeader } from "@/components/ui";
import { FollowUpBadge, RelationshipBadge } from "@/components/recruiters";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = await prisma.recruiter.findUnique({ where: { id }, select: { name: true } });
  return { title: r?.name ?? "Recrutador" };
}

export default async function RecruiterPage({ params }: Props) {
  const { id } = await params;
  const [recruiter, companies] = await Promise.all([
    prisma.recruiter.findUnique({
      where: { id },
      include: {
        company: true,
        interactions: { orderBy: { occurredAt: "desc" }, include: { job: { select: { id: true, title: true } } } },
      },
    }),
    prisma.company.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!recruiter) notFound();

  // vagas da empresa do contato primeiro; consultorias recrutam para várias, então lista as demais também
  const jobs = await prisma.job.findMany({
    select: { id: true, title: true, companyId: true, company: { select: { name: true } } },
    orderBy: { appliedAt: "desc" },
  });
  const jobOptions = [
    ...jobs.filter((j) => j.companyId === recruiter.companyId),
    ...jobs.filter((j) => j.companyId !== recruiter.companyId),
  ].map((j) => ({ id: j.id, label: `${j.title} — ${j.company.name}` }));

  const directionLabel = (d: string) => DIRECTIONS.find((x) => x.value === d)?.label ?? d;

  return (
    <>
      <PageHeader
        back={{ href: "/recrutadores", label: "Recrutadores" }}
        title={recruiter.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {recruiter.company ? <Link href={`/empresas/${recruiter.company.id}`} className="link font-medium">{recruiter.company.name}</Link> : <span>Sem empresa</span>}
            {recruiter.role && (<><span>·</span><span>{recruiter.role}</span></>)}
            {recruiter.linkedinUrl && (<><span>·</span><a href={recruiter.linkedinUrl} target="_blank" rel="noreferrer" className="link">LinkedIn ↗</a></>)}
            <RelationshipBadge value={recruiter.relationship} />
            <FollowUpBadge date={recruiter.nextFollowUp} />
          </span>
        }
        actions={
          <form action={deleteRecruiter.bind(null, recruiter.id)}>
            <ConfirmButton message={`Excluir ${recruiter.name} e todo o histórico de contatos?`}>Excluir</ConfirmButton>
          </form>
        }
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Registrar contato">
            <InteractionForm
              action={addInteraction.bind(null, recruiter.id)}
              jobs={jobOptions}
              relationship={recruiter.relationship}
              nextFollowUp={recruiter.nextFollowUp}
            />
          </Card>

          <Card title={`Histórico (${recruiter.interactions.length})`}>
            {recruiter.interactions.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum contato registrado ainda.</p>
            ) : (
              <ol className="relative space-y-5 border-l border-slate-200 pl-5">
                {recruiter.interactions.map((i) => (
                  <li key={i.id} className="relative">
                    <span className={`absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-white ${i.direction === "IN" ? "bg-emerald-500" : "bg-indigo-500"}`} />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        <span className="font-medium text-slate-700">{directionLabel(i.direction)}</span> · {i.channel} · {formatDateTime(i.occurredAt)}
                        {i.job && (<> · <Link href={`/vagas/${i.job.id}`} className="link">{i.job.title}</Link></>)}
                      </span>
                      <form action={deleteInteraction.bind(null, i.id)}>
                        <ConfirmButton message="Excluir este registro?" className="text-xs text-slate-400 hover:text-rose-600">excluir</ConfirmButton>
                      </form>
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-wrap text-slate-800">{i.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <Card title="Dados do contato" className="lg:col-span-2">
          <RecruiterForm action={updateRecruiter.bind(null, recruiter.id)} recruiter={recruiter} companies={companies} />
        </Card>
      </div>
    </>
  );
}
