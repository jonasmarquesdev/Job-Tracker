import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { deleteCompany, updateCompany } from "@/actions/companies";
import { ConfirmButton } from "@/components/buttons";
import { CompanyForm } from "@/components/forms/CompanyForm";
import { Card, PageHeader, StatusBadge } from "@/components/ui";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await prisma.company.findUnique({ where: { id }, select: { name: true } });
  return { title: c?.name ?? "Empresa" };
}

export default async function CompanyPage({ params }: Props) {
  const { id } = await params;
  const company = await prisma.company.findUnique({
    where: { id },
    include: { jobs: { orderBy: { appliedAt: "desc" } } },
  });
  if (!company) notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/empresas", label: "Empresas" }}
        title={company.name}
        subtitle={company.linkedinUrl && <a href={company.linkedinUrl} target="_blank" rel="noreferrer" className="link">LinkedIn ↗</a>}
        actions={
          <>
            <Link href={`/vagas/nova?companyId=${company.id}`} className="btn-primary">+ Vincular vaga</Link>
            <form action={deleteCompany.bind(null, company.id)}>
              <ConfirmButton message={`Excluir ${company.name} e todas as ${company.jobs.length} vaga(s) vinculadas?`}>Excluir</ConfirmButton>
            </form>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title={`Vagas (${company.jobs.length})`} className="lg:col-span-3">
          {company.jobs.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhuma vaga vinculada. <Link href={`/vagas/nova?companyId=${company.id}`} className="link">Cadastrar a primeira</Link>
            </p>
          ) : (
            <ul className="-my-2 divide-y divide-slate-100">
              {company.jobs.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/vagas/${j.id}`} className="font-medium hover:text-indigo-700">{j.title}</Link>
                    <div className="text-xs text-slate-500">{j.platform} · {formatDateTime(j.appliedAt)}</div>
                  </div>
                  <StatusBadge status={j.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Dados da empresa" className="lg:col-span-2">
          <CompanyForm action={updateCompany.bind(null, company.id)} company={company} />
        </Card>
      </div>
    </>
  );
}
