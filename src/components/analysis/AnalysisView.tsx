import type { Finding, MatchResult, SkillMatch } from "@/lib/matching";
import { Badge, Card, ScoreRing } from "@/components/ui";

const SEVERITY: Record<Finding["severity"], { label: string; dot: string; box: string }> = {
  alta: { label: "Alta", dot: "bg-rose-500", box: "border-rose-200 bg-rose-50/50" },
  media: { label: "Média", dot: "bg-amber-500", box: "border-amber-200 bg-amber-50/50" },
  baixa: { label: "Baixa", dot: "bg-slate-400", box: "border-slate-200 bg-slate-50" },
  positivo: { label: "Ponto forte", dot: "bg-emerald-500", box: "border-emerald-200 bg-emerald-50/50" },
};

const STRENGTH = {
  strong: { label: "Forte", cls: "text-emerald-700" },
  weak: { label: "Fraco", cls: "text-amber-700" },
  missing: { label: "Ausente", cls: "text-rose-700" },
};

function Meter({ label, value, help }: { label: string; value: number | null; help: string }) {
  return (
    <div title={help}>
      <div className="flex justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <span className="font-medium text-slate-900 tabular-nums">{value === null ? "n/d" : `${value}%`}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-slate-100">
        <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${value ?? 0}%` }} />
      </div>
    </div>
  );
}

function FindingList({ items }: { items: Finding[] }) {
  return (
    <ul className="space-y-2">
      {items.map((f, i) => (
        <li key={i} className={`rounded-lg border p-3 ${SEVERITY[f.severity].box}`}>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <span className={`size-2 shrink-0 rounded-full ${SEVERITY[f.severity].dot}`} />
            {f.title}
            {f.severity !== "positivo" && <span className="ml-auto text-[10px] font-normal tracking-wide text-slate-500 uppercase">{SEVERITY[f.severity].label}</span>}
          </div>
          <p className="mt-1 pl-4 text-sm text-slate-600">{f.detail}</p>
        </li>
      ))}
    </ul>
  );
}

function SkillTable({ rows }: { rows: SkillMatch[] }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
            <th className="px-5 py-2 font-medium">Habilidade</th>
            <th className="px-2 py-2 font-medium">Tipo</th>
            <th className="px-2 py-2 text-center font-medium">Na vaga</th>
            <th className="px-2 py-2 text-center font-medium">No CV</th>
            <th className="px-5 py-2 text-right font-medium">Match</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {rows.map((m) => (
            <tr key={m.skill.id}>
              <td className="px-5 py-2"><Badge color={m.skill.category.color}>{m.skill.name}</Badge></td>
              <td className="px-2 py-2 text-xs text-slate-600">
                {m.source === "detected" ? <span title="Citada na descrição, não indexada">detectada</span> : m.required ? <strong className="font-semibold">obrigatória</strong> : "desejável"}
              </td>
              <td className="px-2 py-2 text-center text-slate-500 tabular-nums">{m.jobMentions}×</td>
              <td className="px-2 py-2 text-center text-slate-500 tabular-nums">{m.resumeMentions}×</td>
              <td className={`px-5 py-2 text-right text-xs font-semibold ${STRENGTH[m.strength].cls}`}>
                {m.strength === "missing" ? "✕ " : "✓ "}{STRENGTH[m.strength].label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalysisView({ analysis: a, resumeName }: { analysis: MatchResult; resumeName: string }) {
  const matched = a.skills.filter((s) => s.strength !== "missing");
  const missing = a.skills.filter((s) => s.strength === "missing");
  const negative = a.hypotheses.filter((h) => h.severity !== "positivo");
  const positive = a.hypotheses.filter((h) => h.severity === "positivo");
  const diagTitle =
    a.outcome === "rejected" || a.outcome === "closed"
      ? "Hipóteses de não aprovação"
      : a.outcome === "advanced" || a.outcome === "approved"
        ? "Por que você avançou e como se preparar"
        : "Hipóteses sobre suas chances";

  return (
    <div className="space-y-6">
      {/* Resumo */}
      <div className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <div className="flex shrink-0 justify-center"><ScoreRing score={a.score} tone={a.level.tone} /></div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <div className="text-xs text-slate-500">Currículo: {resumeName}</div>
            <div className="text-lg font-semibold text-slate-900">Aderência {a.level.label.toLowerCase()}</div>
            <p className="text-sm text-slate-600">{a.headline}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Meter label="Habilidades (60%)" value={a.breakdown.skills} help="Skills indexadas (obrigatórias pesam 2×) e detectadas na descrição" />
            <Meter label="Palavras-chave (25%)" value={a.breakdown.keywords} help="Termos mais frequentes da descrição presentes no CV" />
            <Meter label="Requisitos (15%)" value={a.breakdown.requirements} help="Senioridade, anos de experiência, idioma, formação" />
          </div>
        </div>
      </div>

      {/* Diagnóstico */}
      <Card title={diagTitle}>
        <div className="space-y-5">
          {negative.length > 0 && <FindingList items={negative} />}
          {positive.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-emerald-700 uppercase">Pontos fortes</h3>
              <FindingList items={positive} />
            </div>
          )}
          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-indigo-700 uppercase">Sugestões práticas</h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700 marker:text-indigo-500">
              {a.suggestions.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </div>
        </div>
      </Card>

      {/* Match de habilidades */}
      <Card title={`Habilidades: ${matched.length} de ${a.skills.length} encontradas no currículo`}>
        {a.skills.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma habilidade indexada ou detectada. Indexe skills na vaga para uma análise mais precisa.</p>
        ) : (
          <>
            {a.byCategory.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {a.byCategory.map((c) => (
                  <Badge key={c.name} color={c.color}>{c.name}: {c.matched}/{c.total}</Badge>
                ))}
              </div>
            )}
            <SkillTable rows={a.skills} />
            {missing.length > 0 && (
              <p className="mt-3 text-xs text-slate-500">“Fraco” = aparece só 1 vez no CV. “Detectada” = citada na descrição, mas não indexada na vaga (peso menor).</p>
            )}
          </>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Gaps */}
        <Card title="Gaps e pontos de atenção">
          {a.gaps.length === 0 ? <p className="text-sm text-emerald-700">Nenhum gap relevante encontrado. 🎯</p> : <FindingList items={a.gaps} />}
        </Card>

        {/* Requisitos + keywords */}
        <div className="space-y-6">
          {a.requirements.length > 0 && (
            <Card title="Requisitos estruturais">
              <ul className="space-y-2 text-sm">
                {a.requirements.map((r) => (
                  <li key={r.key} className="flex gap-2">
                    <span className={r.met === true ? "text-emerald-600" : r.met === false ? "text-rose-600" : "text-amber-600"}>
                      {r.met === true ? "✓" : r.met === false ? "✕" : "?"}
                    </span>
                    <div>
                      <div className="font-medium text-slate-800">{r.label}</div>
                      <div className="text-xs text-slate-500">Vaga: {r.expected} · CV: {r.found}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Palavras-chave da vaga (visão ATS)">
            <div className="flex flex-wrap gap-1.5">
              {a.keywords.map((k) => (
                <span key={k.term} title={`${k.jobCount}× na vaga · ${k.resumeCount}× no CV`}
                  className={`rounded px-1.5 py-0.5 text-xs ${k.inResume ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700 line-through decoration-rose-300"}`}>
                  {k.term}<sup className="ml-0.5 text-[9px] opacity-60">{k.jobCount}</sup>
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">Verde = presente no CV; riscado = ausente. Número = frequência na vaga.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
