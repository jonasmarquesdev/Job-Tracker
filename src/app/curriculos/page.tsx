import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatBytes, formatDateTime } from "@/lib/format";
import { deleteResume, renameResume, setActiveResume } from "@/actions/resumes";
import { ConfirmButton, SubmitButton } from "@/components/buttons";
import { ResumeUpload } from "@/components/forms/ResumeUpload";
import { Badge, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Currículos" };
export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  const resumes = await prisma.resume.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] });

  return (
    <>
      <PageHeader
        title="Currículos"
        subtitle="Mantenha versões nomeadas e compare a aderência de cada uma às vagas. O currículo ativo é o padrão nas análises."
        actions={resumes.length > 0 && <Link href="/curriculos/otimizar" className="btn-primary">✨ Otimizar para uma vaga</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Enviar novo currículo" className="h-fit lg:col-span-2">
          <ResumeUpload />
          <p className="mt-4 text-xs text-slate-500">
            O texto é extraído no servidor (unpdf / pdf.js). PDFs escaneados (imagem) não têm texto extraível; exporte do editor original.
          </p>
        </Card>

        <div className="space-y-3 lg:col-span-3">
          {resumes.length === 0 && <div className="card p-6 text-sm text-slate-500">Nenhum currículo enviado ainda.</div>}
          {resumes.map((r) => (
            <div key={r.id} className={`card p-4 ${r.isActive ? "border-indigo-300 ring-1 ring-indigo-200" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">{r.name}</span>
                    {r.isActive && <Badge color="indigo">Ativo</Badge>}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {r.fileName} · {r.pageCount} pág. · {formatBytes(r.fileSize)} · {r.text.length.toLocaleString("pt-BR")} caracteres · enviado em {formatDateTime(r.createdAt)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.filePath && <a href={`/api/resumes/${r.id}/file`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">Abrir PDF</a>}
                  <Link href={`/curriculos/${r.id}/imprimir`} className="btn-secondary btn-sm">Imprimir / PDF</Link>
                  {!r.isActive && (
                    <form action={setActiveResume.bind(null, r.id)}>
                      <SubmitButton className="btn-secondary btn-sm" pendingText="…">Tornar ativo</SubmitButton>
                    </form>
                  )}
                  <form action={deleteResume.bind(null, r.id)}>
                    <ConfirmButton className="btn-danger btn-sm" message={`Excluir "${r.name}"?`}>Excluir</ConfirmButton>
                  </form>
                </div>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-indigo-700 select-none">Ver texto extraído / renomear</summary>
                <form action={renameResume.bind(null, r.id)} className="mt-3 flex gap-2">
                  <input name="name" defaultValue={r.name} className="input py-1.5" aria-label="Nome da versão" />
                  <SubmitButton className="btn-secondary btn-sm shrink-0">Renomear</SubmitButton>
                </form>
                <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-50 p-3 text-xs whitespace-pre-wrap text-slate-700">{r.text}</pre>
              </details>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
