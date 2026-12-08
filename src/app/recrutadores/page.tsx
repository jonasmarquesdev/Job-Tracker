import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { RELATIONSHIPS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui";
import { FollowUpBadge, RelationshipBadge } from "@/components/recruiters";

export const metadata: Metadata = { title: "Recrutadores" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ rel?: string }> };

export default async function RecruitersPage({ searchParams }: Props) {
  const { rel } = await searchParams;
  const recruiters = await prisma.recruiter.findMany({
    where: rel ? { relationship: rel } : {},
    include: {
      company: { select: { name: true } },
      interactions: { orderBy: { occurredAt: "desc" }, take: 1 },
      _count: { select: { interactions: true } },
    },
  });

  // follow-ups agendados primeiro (mais próximos/atrasados no topo), depois os sem data por nome
  recruiters.sort((a, b) =>
    a.nextFollowUp && b.nextFollowUp ? a.nextFollowUp.getTime() - b.nextFollowUp.getTime()
      : a.nextFollowUp ? -1 : b.nextFollowUp ? 1 : a.name.localeCompare(b.name),
  );

  const chip = (value: string | undefined, label: string) => (
    <Link
      key={label}
      href={value ? `/recrutadores?rel=${value}` : "/recrutadores"}
      className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
        rel === value ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Recrutadores"
        subtitle="Sua rede de RH: quem é quem, o que foi conversado e quando retomar."
        actions={<Link href="/recrutadores/novo" className="btn-primary">+ Novo contato</Link>}
      />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {chip(undefined, "Todos")}
        {RELATIONSHIPS.map((r) => chip(r.value, r.label))}
      </div>

      {recruiters.length === 0 ? (
        <EmptyState title={rel ? "Nenhum contato com essa relação" : "Nenhum recrutador cadastrado"}
          action={<Link href="/recrutadores/novo" className="btn-primary">Cadastrar contato</Link>}>
          Registre recrutadores com quem você conversou para lembrar do histórico e retomar o contato na hora certa.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recruiters.map((r) => {
            const last = r.interactions[0];
            return (
              <Link key={r.id} href={`/recrutadores/${r.id}`} className="card block p-4 transition hover:border-indigo-200">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{r.name}</div>
                    <div className="truncate text-sm text-slate-500">{r.company?.name ?? "Sem empresa"}{r.role && ` · ${r.role}`}</div>
                  </div>
                  <RelationshipBadge value={r.relationship} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <FollowUpBadge date={r.nextFollowUp} />
                  <span>{r._count.interactions} contato(s){last && ` · último em ${formatDate(last.occurredAt)}`}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
