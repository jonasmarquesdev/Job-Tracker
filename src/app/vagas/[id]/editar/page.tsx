import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCatalog } from "@/lib/queries";
import { updateJob } from "@/actions/jobs";
import { JobForm } from "@/components/forms/JobForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Editar candidatura" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, companies, catalog, categories] = await Promise.all([
    prisma.job.findUnique({ where: { id }, include: { skills: true } }),
    prisma.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getCatalog(),
    prisma.skillCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!job) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Editar candidatura" back={{ href: `/vagas/${id}`, label: job.title }} />
      <JobForm
        action={updateJob.bind(null, id)}
        companies={companies}
        catalog={catalog}
        categories={categories}
        submitLabel="Salvar alterações"
        defaults={{
          ...job,
          skills: job.skills.map((s) => ({ skillId: s.skillId, required: s.required })),
        }}
      />
    </div>
  );
}
