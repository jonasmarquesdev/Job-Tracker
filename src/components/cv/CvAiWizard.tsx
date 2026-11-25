"use client";

import { useMemo, useState, useTransition } from "react";
import { analyzeForJob, buildCvForJob, type CvAnalysis, type CvBuild } from "@/actions/cv-ia";
import { saveGeneratedResume } from "@/actions/resumes";
import { SubmitButton } from "@/components/buttons";

type SavedJob = { id: string; title: string; company: string; description: string };

/** Termos genéricos que ainda não deveriam aparecer no texto final (ponto 5). */
const CLICHES = [
  "proativo", "proativa", "proatividade", "trabalho em equipe", "comunicativo", "comunicativa", "dinâmico", "dinâmica",
  "focado em resultados", "focada em resultados", "apaixonado", "apaixonada", "resiliente", "facilidade de aprendizado",
  "perfil analítico", "boa comunicação", "fácil adaptação", "flexível", "comprometido", "comprometida", "organizado", "organizada",
];

function findCliches(text: string) {
  const t = text.toLowerCase();
  return CLICHES.filter((c) => t.includes(c));
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost btn-sm"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
    >
      {done ? "✓ Copiado" : "Copiar"}
    </button>
  );
}

function List({ items, tone = "slate" }: { items: string[]; tone?: "slate" | "rose" | "amber" | "emerald" }) {
  const color = { slate: "text-slate-700", rose: "text-rose-800", amber: "text-amber-800", emerald: "text-emerald-800" }[tone];
  return (
    <ul className={`list-disc space-y-1 pl-5 text-sm ${color}`}>
      {items.map((i, k) => <li key={k}>{i}</li>)}
    </ul>
  );
}

export function CvAiWizard({ resumeName, jobs }: { resumeName: string; jobs: SavedJob[] }) {
  const [jobId, setJobId] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");

  const [analysis, setAnalysis] = useState<CvAnalysis | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [build, setBuild] = useState<CvBuild | null>(null);
  const [cvText, setCvText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [stage, setStage] = useState<"analyze" | "build" | null>(null);

  const job = { title, description };
  const remainingCliches = useMemo(() => findCliches(cvText), [cvText]);
  const selectedJob = jobs.find((j) => j.id === jobId);
  // nome da versão salva (e do PDF): vaga + empresa
  const defaultName = ["CV", title.trim(), company.trim()].filter(Boolean).join(" – ");

  const pickJob = (id: string) => {
    setJobId(id);
    const j = jobs.find((x) => x.id === id);
    if (j) {
      setTitle(j.title);
      setCompany(j.company);
      setDescription(j.description);
    }
  };

  const runAnalysis = () => {
    setError(null);
    setStage("analyze");
    start(async () => {
      const res = await analyzeForJob(job);
      if (res.ok) {
        const { ok: _ok, ...a } = res;
        setAnalysis(a);
        setAnswers(a.questions.map(() => ""));
        setBuild(null);
        setCvText("");
      } else setError(res.error);
    });
  };

  const runBuild = () => {
    if (!analysis) return;
    setError(null);
    setStage("build");
    start(async () => {
      const res = await buildCvForJob({
        job,
        analysis,
        answers: analysis.questions.map((q, i) => ({ question: q, answer: answers[i] ?? "" })),
      });
      if (res.ok) {
        const { ok: _ok, ...b } = res;
        setBuild(b);
        setCvText(b.cv);
      } else setError(res.error);
    });
  };

  const answeredCount = answers.filter((a) => a.trim()).length;

  return (
    <div className="space-y-6">
      {/* ---------------- Vaga ---------------- */}
      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Vaga</h2>
          <span className="text-xs text-slate-500">Currículo base: <strong>{resumeName}</strong> (ativo)</span>
        </div>
        {jobs.length > 0 && (
          <div>
            <label className="label" htmlFor="saved-job">Preencher com uma candidatura salva (opcional)</label>
            <select id="saved-job" className="input" value={jobId} onChange={(e) => pickJob(e.target.value)}>
              <option value="">Digitar manualmente…</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.company} · {j.title}</option>)}
            </select>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="job-title">Título da vaga</label>
            <input id="job-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Desenvolvedor(a) Back-end Pleno" />
          </div>
          <div>
            <label className="label" htmlFor="job-company">Empresa</label>
            <input id="job-company" className="input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Ex.: Getronics" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="job-desc">Descrição da vaga</label>
          <textarea id="job-desc" rows={8} className="input text-sm" value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Cole aqui o anúncio completo: responsabilidades, requisitos, diferenciais…" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" onClick={runAnalysis} disabled={pending}>
            {pending && stage === "analyze" ? "Analisando… (pode levar ~1 min)" : analysis ? "Refazer análise e perguntas" : "1. Analisar e me entrevistar"}
          </button>
          <span className="text-xs text-slate-500">Telefone e e-mail não são enviados à IA; nome e contato do CV são mantidos exatamente como estão.</span>
        </div>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      </section>

      {analysis && (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* ---------------- Triagem + lacunas ---------------- */}
          <div className="space-y-6">
            <section className="card space-y-3 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Triagem de 10 segundos do recrutador</h2>
              {analysis.recruiter.verdict && <p className="text-sm text-slate-800">{analysis.recruiter.verdict}</p>}
              {analysis.recruiter.discardReasons.length > 0 && (
                <>
                  <p className="text-xs font-medium text-slate-500 uppercase">Motivos para descartar</p>
                  <List items={analysis.recruiter.discardReasons} tone="rose" />
                </>
              )}
            </section>

            {analysis.gaps.length > 0 && (
              <section className="card space-y-3 p-5">
                <h2 className="text-sm font-semibold text-slate-900">O que a vaga repete e seu CV não mostra</h2>
                <ul className="space-y-2">
                  {analysis.gaps.map((g, i) => (
                    <li key={i} className="text-sm">
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-900">{g.term}</span>
                      {g.detail && <span className="ml-2 text-slate-600">{g.detail}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* ---------------- Entrevista ---------------- */}
          <section className="card space-y-4 p-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Entrevista: resultados que você esqueceu de escrever</h2>
              <p className="mt-1 text-xs text-slate-500">
                Responda só o que for verdade. Números aproximados são ok (“cerca de 30%”). Deixe em branco o que não souber: a IA não vai inventar.
              </p>
            </div>
            {analysis.questions.map((q, i) => (
              <div key={i}>
                <label className="label" htmlFor={`q${i}`}>{i + 1}. {q}</label>
                <textarea id={`q${i}`} rows={2} className="input text-sm" value={answers[i] ?? ""}
                  onChange={(e) => setAnswers((cur) => cur.map((a, k) => (k === i ? e.target.value : a)))} />
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn-primary" onClick={runBuild} disabled={pending}>
                {pending && stage === "build" ? "Montando o currículo… (pode levar ~2 min)" : build ? "Gerar de novo" : "2. Montar currículo"}
              </button>
              <span className="text-xs text-slate-500">{answeredCount}/{analysis.questions.length} respondidas</span>
            </div>
          </section>
        </div>
      )}

      {build && (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* ---------------- CV ---------------- */}
          <div className="space-y-4">
            <section className="card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Currículo ATS para a vaga</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{cvText.length.toLocaleString("pt-BR")} caracteres</span>
                  <CopyButton text={cvText} />
                </div>
              </div>
              {remainingCliches.length > 0 && (
                <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  ⚠ Ainda há termos genéricos no texto: <strong>{remainingCliches.join(", ")}</strong>.
                </p>
              )}
              <textarea value={cvText} onChange={(e) => setCvText(e.target.value)} rows={28}
                className="input font-sans text-[13px] leading-relaxed" aria-label="Currículo gerado (editável)" />
            </section>

            <form action={saveGeneratedResume} className="card space-y-3 p-5">
              <input type="hidden" name="text" value={cvText} />
              <input type="hidden" name="jobId" value={selectedJob && selectedJob.title === title.trim() ? selectedJob.id : ""} />
              <input type="hidden" name="baseName" value={resumeName} />
              <div>
                <label className="label" htmlFor="cv-name">Nome da nova versão</label>
                <input id="cv-name" name="name" className="input" key={defaultName} defaultValue={defaultName} required />
                <p className="mt-1 text-xs text-slate-500">Também é o nome do arquivo ao salvar o PDF.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="active" className="size-4 accent-indigo-600" />
                Definir como currículo ativo
              </label>
              <SubmitButton pendingText="Salvando…">Salvar como nova versão</SubmitButton>
              <p className="text-xs text-slate-500">O original “{resumeName}” não é alterado. Depois de salvar, use “Imprimir / PDF” na aba Currículos.</p>
            </form>
          </div>

          {/* ---------------- Resumo, Gupy e revisão ---------------- */}
          <div className="space-y-4">
            {build.summary && (
              <section className="card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Resumo profissional</h2>
                  <CopyButton text={build.summary} />
                </div>
                <p className="text-sm whitespace-pre-wrap text-slate-800">{build.summary}</p>
              </section>
            )}
            {build.aboutYou && (
              <section className="card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">“Sobre você” (Gupy)</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{build.aboutYou.length} caracteres</span>
                    <CopyButton text={build.aboutYou} />
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap text-slate-800">{build.aboutYou}</p>
              </section>
            )}
            <section className="card space-y-4 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Revisão final: confira se não ficou nada que você não fez</h2>
              {build.review.warnings.length > 0 ? (
                <div>
                  <p className="mb-1 text-xs font-medium text-amber-800 uppercase">Confira estas afirmações</p>
                  <List items={build.review.warnings} tone="amber" />
                </div>
              ) : (
                <p className="text-sm text-emerald-700">A IA não apontou afirmações duvidosas. Mesmo assim, leia o CV inteiro antes de enviar.</p>
              )}
              {build.review.removed.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-slate-500 uppercase">Removido na revisão (sem evidência)</p>
                  <List items={build.review.removed} />
                </div>
              )}
              {build.removedCliches.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-slate-500 uppercase">Termos genéricos cortados</p>
                  <div className="flex flex-wrap gap-1.5">
                    {build.removedCliches.map((c) => <span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 line-through">{c}</span>)}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
