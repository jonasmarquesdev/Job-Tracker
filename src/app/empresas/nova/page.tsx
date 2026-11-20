import type { Metadata } from "next";
import { createCompany } from "@/actions/companies";
import { CompanyForm } from "@/components/forms/CompanyForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Nova empresa" };

export default function NewCompanyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Nova empresa"
        subtitle="Depois de salvar, você segue direto para o cadastro da vaga vinculada."
        back={{ href: "/empresas", label: "Empresas" }}
      />
      <div className="card p-5">
        <CompanyForm action={createCompany} />
      </div>
    </div>
  );
}
