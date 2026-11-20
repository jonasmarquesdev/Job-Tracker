import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCatalog } from "@/lib/queries";
import { createJob } from "@/actions/jobs";
import { JobForm } from "@/components/forms/JobForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Nova candidatura" };

export default async function NewJobPage({ searchParams }: { searchParams: Promise<{ companyId?: string }> }) {
  const { companyId } = await searchParams;
  const [companies, catalog, categories] = await Promise.all([
    prisma.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getCatalog(),
    prisma.skillCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const preset = companies.find((c) => c.id === companyId);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Nova candidatura"
        subtitle={preset ? <>Empresa <strong>{preset.name}</strong> cadastrada. Agora vincule a vaga.</> : "Selecione uma empresa existente ou cadastre uma nova no mesmo fluxo."}
        back={{ href: "/vagas", label: "Candidaturas" }}
      />
      <JobForm action={createJob} companies={companies} catalog={catalog} categories={categories} defaults={{ companyId: preset?.id }} />
    </div>
  );
}
