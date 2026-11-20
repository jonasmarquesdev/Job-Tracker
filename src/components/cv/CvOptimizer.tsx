"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { analyzeMatch, skillTerms, type CatalogSkill, type MatchInput } from "@/lib/matching";
import { countAnyTerm, prepare } from "@/lib/matching/text";
import { buildDraft, composeCv, type DraftSection, type SkillOption } from "@/lib/cv/optimize";
import { saveGeneratedResume } from "@/actions/resumes";
import { generateCvWithAI } from "@/actions/ai";
import { ScorePill } from "@/components/ui";
import { SubmitButton } from "@/components/buttons";

const REL_LABEL: Record<SkillOption["relevance"], string> = {
  required: "obrigatória",
  desirable: "desejável",
  detected: "citada na vaga",
  none: "",
};

const LEVELS = ["Básico", "Intermediário", "Avançado", "Fluente"];

function tone(score: number) {
  return score >= 80 ? "emerald" : score >= 65 ? "teal" : score >= 45 ? "amber" : score >= 25 ? "orange" : "rose";
}

export function CvOptimizer({
  resume,
  job,
  jobId,
  jobLabel,
  catalog,
}: {
  resume: { id: string; name: string; text: string };
  job: MatchInput["job"];
  jobId: string;
  jobLabel: string;
  catalog: CatalogSkill[];
}) {
  const draft = useMemo(() => buildDraft({ resumeText: resume.text, job, catalog }), [resume.text, job, catalog]);

  const [sections, setSections] = useState<DraftSection[]>(draft.sections);
  const [cvSelected, setCvSelected] = useState<Set<string>>(() => new Set(draft.cvSkills.map((s) => s.id)));
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [extraSkills, setExtraSkills] = useState(draft.extraSkills);
  const [highlight, setHighlight] = useState(true);
  const [english, setEnglish] = useState("");

  const skills = useMemo(
    () => [...draft.cvSkills.filter((s) => cvSelected.has(s.id)), ...draft.missing.filter((s) => confirmed.has(s.id))],
    [draft, cvSelected, confirmed],
  );

  const text = useMemo(
    () => composeCv({ header: draft.header, sections, skillsTitle: draft.skillsTitle, extraSkills, skills, highlight, english }),
    [draft, sections, extraSkills, skills, highlight, english],
  );

  // ---- versão reescrita pela IA (DeepSeek) (substitui a prévia enquanto existir)
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPending, startAi] = useTransition();
  const runAi = () => {
    setAiError(null);
    startAi(async () => {
      const res = await generateCvWithAI({
        jobId,
        confirmedSkills: draft.missing.filter((s) => confirmed.has(s.id)).map((s) => s.name),
        english,
      });
      if (res.ok) setAiText(res.text);
      else setAiError(res.error);
    });
  };

  const finalText = aiText ?? text;

  // tecnologias que a IA citou mas não estão no CV original nem foram confirmadas
  const unverified = useMemo(() => {
    if (!aiText) return [];
    const allowed = new Set(skills.map((s) => s.id));
    const original = prepare(resume.text);
    const generated = prepare(aiText);
    return catalog
      .filter((s) => !allowed.has(s.id) && countAnyTerm(original, skillTerms(s)) === 0 && countAnyTerm(generated, skillTerms(s)) > 0)
      .map((s) => s.name);
  }, [aiText, skills, resume.text, catalog]);

  const deferredText = useDeferredValue(finalText);
  const result = useMemo(() => analyzeMatch({ job, resumeText: deferredText, catalog }), [job, deferredText, catalog]);

  const before = draft.baseline.score;
  const stillMissing = result.skills.filter((s) => s.source === "indexed" && s.required && s.strength === "missing");

  const toggle = (set: Set<string>, id: string, update: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    update(next);
  };
  const editSection = (id: string, patch: Partial<DraftSection>) =>
    setSections((cur) => cur.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {/* ------------------------- Editor ------------------------- */}
      <div className="space-y-6">
        <div className="card flex flex-wrap items-center gap-4 p-4">
          <div className="text-sm text-slate-600">Aderência</div>
          <div className="flex items-center gap-2">
            <ScorePill score={before} tone={tone(before)} />
            <span className="text-slate-400">→</span>
            <span className="text-2xl font-semibold tabular-nums text-slate-900">{result.score}%</span>
            {result.score !== before && (
              <span className={`text-sm font-medium ${result.score > before ? "text-emerald-700" : "text-rose-700"}`}>
                {result.score > before ? "+" : ""}{result.score - before} pts
              </span>
            )}
          </div>
          <div className="ml-auto text-xs text-slate-500">
            Habilidades {result.breakdown.skills ?? "–"}% · Palavras-chave {result.breakdown.keywords ?? "–"}% · Requisitos {result.breakdown.requirements ?? "–"}%
          </div>
        </div>

        {/* Habilidades ausentes */}
        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">1. Habilidades da vaga que não estão no seu CV</h2>
          <p className="mt-1 mb-3 text-xs text-slate-500">
            Marque <strong>apenas o que você realmente domina</strong>: tudo que está no currículo pode ser cobrado na entrevista técnica.
          </p>
          {draft.missing.length === 0 ? (
            <p className="text-sm text-emerald-700">Seu currículo já cita todas as habilidades da vaga. 🎯</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {draft.missing.map((s) => {
                const on = confirmed.has(s.id);
                return (
                  <button key={s.id} type="button" onClick={() => toggle(confirmed, s.id, setConfirmed)}
                    className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition ${on ? "bg-emerald-50 text-emerald-800 ring-emerald-300" : "bg-white text-slate-700 ring-slate-300 hover:ring-slate-400"}`}>
                    {on ? "✓ " : "+ "}{s.name}
                    <span className={`ml-1.5 text-[10px] ${s.relevance === "required" ? "text-rose-600" : "text-slate-400"}`}>{REL_LABEL[s.relevance]}</span>
                  </button>
                );
              })}
            </div>
          )}
          {draft.englishRequired && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-700">A vaga pede inglês{draft.englishInCv ? "" : " e seu CV não informa o nível"}. Seu nível:</span>
              <select className="input w-auto py-1 text-sm" value={english} onChange={(e) => setEnglish(e.target.value)}>
                <option value="">Não alterar</option>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
          )}
        </section>

        {/* Habilidades do CV */}
        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">2. Seção “{draft.skillsTitle}” (gerada)</h2>
          <p className="mt-1 mb-3 text-xs text-slate-500">Habilidades encontradas no seu CV. As pedidas pela vaga aparecem primeiro. Desmarque o que não quiser listar.</p>
          <div className="flex flex-wrap gap-1.5">
            {draft.cvSkills.map((s) => {
              const on = cvSelected.has(s.id);
              return (
                <button key={s.id} type="button" onClick={() => toggle(cvSelected, s.id, setCvSelected)}
                  className={`rounded-full px-2.5 py-1 text-xs ring-1 ring-inset ${on ? "bg-indigo-50 text-indigo-800 ring-indigo-200" : "bg-white text-slate-400 line-through ring-slate-200"}`}>
                  {s.name}{s.relevance !== "none" && " ★"}
                </button>
              );
            })}
          </div>
          <label className="label mt-4" htmlFor="extra">Outras habilidades (texto livre, uma por linha)</label>
          <textarea id="extra" rows={2} className="input text-sm" value={extraSkills} onChange={(e) => setExtraSkills(e.target.value)}
            placeholder="Ex.: • Ferramentas: VS Code, Jira" />
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} className="size-4 accent-indigo-600" />
            Adicionar ao resumo uma linha com as tecnologias alinhadas à vaga
          </label>
        </section>

        {/* Seções editáveis */}
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">3. Revise as seções</h2>
          <div className="space-y-4">
            {sections.map((s) => (
              <div key={s.id}>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <input value={s.title} onChange={(e) => editSection(s.id, { title: e.target.value })}
                    className="rounded border border-transparent px-1 text-xs font-semibold tracking-wide text-slate-700 uppercase hover:border-slate-200 focus:border-indigo-400 focus:outline-none" />
                  {s.changes.map((c) => <span key={c} className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-700">✨ {c}</span>)}
                  {s.original && s.body !== s.original && (
                    <button type="button" onClick={() => editSection(s.id, { body: s.original, changes: [] })} className="ml-auto text-xs text-slate-500 hover:text-slate-800">
                      Restaurar original
                    </button>
                  )}
                </div>
                <textarea rows={Math.min(14, Math.max(2, s.body.split("\n").length + 1))} className="input text-[13px] leading-relaxed"
                  value={s.body} onChange={(e) => editSection(s.id, { body: e.target.value })} />
              </div>
            ))}
          </div>
        </section>

        {draft.missingKeywords.length > 0 && (
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-slate-900">Termos da vaga que ainda não aparecem no CV</h2>
            <p className="mt-1 mb-3 text-xs text-slate-500">Use nas seções acima somente se forem verdadeiros para você. ATS e recrutadores buscam correspondência literal.</p>
            <div className="flex flex-wrap gap-1.5">
              {draft.missingKeywords.map((k) => {
                const nowIn = result.keywords.find((x) => x.term === k)?.inResume;
                return <span key={k} className={`rounded px-1.5 py-0.5 text-xs ${nowIn ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{nowIn ? "✓ " : ""}{k}</span>;
              })}
            </div>
          </section>
        )}
      </div>

      {/* ------------------------- Prévia ------------------------- */}
      <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <section className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              {aiText ? "Versão reescrita pela IA" : "Prévia do currículo"}
            </h2>
            <span className="text-xs text-slate-500">{finalText.length.toLocaleString("pt-BR")} caracteres</span>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary btn-sm" onClick={runAi} disabled={aiPending}>
              {aiPending ? "Gerando com o DeepSeek… (pode levar ~1 min)" : aiText ? "✨ Gerar de novo" : "✨ Reescrever com IA"}
            </button>
            {aiText && !aiPending && (
              <button type="button" className="btn-ghost btn-sm" onClick={() => setAiText(null)}>
                Voltar à versão sem IA
              </button>
            )}
            <span className="text-xs text-slate-500">Usa o currículo ativo, a vaga e as habilidades confirmadas. Telefone e e-mail não são enviados.</span>
          </div>
          {aiError && <p className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{aiError}</p>}
          {unverified.length > 0 && (
            <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              ⚠ A IA citou tecnologias que não estão no seu currículo nem foram confirmadas: <strong>{unverified.join(", ")}</strong>. Remova-as abaixo se não forem verdadeiras.
            </p>
          )}

          {aiText ? (
            <textarea value={aiText} onChange={(e) => setAiText(e.target.value)} rows={24}
              className="input font-sans text-[13px] leading-relaxed" aria-label="Currículo gerado pela IA (editável)" />
          ) : (
            <pre className="max-h-[60vh] overflow-auto rounded-lg bg-slate-50 p-4 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-slate-800">{text}</pre>
          )}
          {stillMissing.length > 0 && (
            <p className="mt-3 text-xs text-amber-700">
              Obrigatórias ainda ausentes: {stillMissing.map((s) => s.skill.name).join(", ")}.
            </p>
          )}
        </section>

        <form action={saveGeneratedResume} className="card space-y-3 p-5">
          <input type="hidden" name="text" value={finalText} />
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="baseName" value={resume.name} />
          <div>
            <label className="label" htmlFor="cv-name">Nome da nova versão</label>
            <input id="cv-name" name="name" className="input" key={aiText ? "ai" : "local"}
              defaultValue={`CV otimizado${aiText ? " (IA)" : ""} – ${jobLabel}`} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="active" className="size-4 accent-indigo-600" />
            Definir como currículo ativo
          </label>
          <SubmitButton pendingText="Salvando…">Salvar nova versão e ver análise</SubmitButton>
          <p className="text-xs text-slate-500">O original “{resume.name}” não é alterado. Depois de salvar, use “Imprimir / PDF” na aba Currículos.</p>
        </form>
      </div>
    </div>
  );
}
