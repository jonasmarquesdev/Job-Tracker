import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { statusInfo } from "@/lib/constants";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Empresas" };
export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const companies = await prisma.company.findMany({
    orderBy: { name: "asc" },
    include: { jobs: { select: { status: true, appliedAt: true }, orderBy: { appliedAt: "desc" } } },
  });

  return (
    <>
      <PageHeader title="Empresas" subtitle={`${companies.length} cadastrada(s)`} actions={<Link href="/empresas/nova" className="btn-primary">+ Nova empresa</Link>} />
      {companies.length === 0 ? (
        <EmptyState title="Nenhuma empresa cadastrada" action={<Link href="/empresas/nova" className="btn-primary">Cadastrar empresa</Link>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => {
            const active = c.jobs.filter((j) => ["pending", "advanced"].includes(statusInfo(j.status).outcome)).length;
            return (
              <Link key={c.id} href={`/empresas/${c.id}`} className="card block p-4 transition hover:border-indigo-200">
                <div className="font-medium text-slate-900">{c.name}</div>
                <div className="mt-1 text-sm text-slate-500">
                  {c.jobs.length} vaga(s){active > 0 && ` · ${active} em andamento`}
                </div>
                {c.notes && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{c.notes}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
