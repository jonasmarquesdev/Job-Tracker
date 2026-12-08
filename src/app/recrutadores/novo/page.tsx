import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { createRecruiter } from "@/actions/recruiters";
import { RecruiterForm } from "@/components/forms/RecruiterForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Novo recrutador" };

type Props = { searchParams: Promise<{ companyId?: string }> };

export default async function NewRecruiterPage({ searchParams }: Props) {
  const [{ companyId }, companies] = await Promise.all([
    searchParams,
    prisma.company.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Novo contato"
        subtitle="Depois de salvar, registre as conversas na página do contato."
        back={{ href: "/recrutadores", label: "Recrutadores" }}
      />
      <div className="card p-5">
        <RecruiterForm action={createRecruiter} companies={companies} defaultCompanyId={companyId} />
      </div>
    </div>
  );
}
