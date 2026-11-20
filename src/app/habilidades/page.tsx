import Link from "next/link";
import type { Metadata } from "next";
import { getCategoriesWithSkills } from "@/lib/queries";
import { deleteCategory, deleteSkill, updateSkill } from "@/actions/skills";
import { ConfirmButton, SubmitButton } from "@/components/buttons";
import { CategoryForm, SkillForm } from "@/components/forms/SkillForms";
import { Badge, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Habilidades" };
export const dynamic = "force-dynamic";

export default async function SkillsPage() {
  const categories = await getCategoriesWithSkills();
  const options = categories.map((c) => ({ id: c.id, name: c.name }));

  return (
    <>
      <PageHeader
        title="Habilidades e categorias"
        subtitle="Catálogo usado para indexar vagas. Os sinônimos (aliases) ajudam o motor de match a reconhecer variações no currículo e na descrição (ex.: k8s → Kubernetes)."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card title="Nova habilidade"><SkillForm categories={options} /></Card>
          <Card title="Nova categoria"><CategoryForm /></Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          {categories.map((c) => (
            <Card
              key={c.id}
              title={<span className="flex items-center gap-2"><Badge color={c.color}>{c.name}</Badge><span className="font-normal text-slate-500">{c.skills.length} habilidade(s)</span></span>}
              actions={c.skills.length === 0 && (
                <form action={deleteCategory.bind(null, c.id)}>
                  <ConfirmButton className="btn-ghost btn-sm" message={`Excluir categoria ${c.name}?`}>Excluir</ConfirmButton>
                </form>
              )}
            >
              {c.skills.length === 0 ? (
                <p className="text-sm text-slate-500">Categoria vazia.</p>
              ) : (
                <ul className="-my-2 divide-y divide-slate-100">
                  {c.skills.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                      <div className="w-40 shrink-0">
                        <div className="text-sm font-medium text-slate-800">{s.name}</div>
                        <Link href={`/vagas?skillId=${s.id}`} className="text-xs text-slate-500 hover:text-indigo-700">{s._count.jobs} vaga(s)</Link>
                      </div>
                      <form action={updateSkill.bind(null, s.id)} className="flex min-w-0 flex-1 flex-wrap gap-2">
                        <input name="aliases" defaultValue={s.aliases} placeholder="sinônimos, separados, por vírgula" className="input min-w-40 flex-1 py-1.5 text-xs" aria-label={`Sinônimos de ${s.name}`} />
                        <select name="categoryId" defaultValue={c.id} className="input w-auto py-1.5 text-xs" aria-label="Categoria">
                          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                        <SubmitButton className="btn-secondary btn-sm" pendingText="…">Salvar</SubmitButton>
                      </form>
                      <form action={deleteSkill.bind(null, s.id)}>
                        <ConfirmButton className="btn-ghost btn-sm text-rose-600" message={`Excluir ${s.name}? Ela será removida de ${s._count.jobs} vaga(s).`}>✕</ConfirmButton>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
