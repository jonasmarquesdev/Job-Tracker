"use client";

import { useMemo, useState } from "react";
import { badgeClass } from "@/lib/colors";
import { countAnyTerm, normalize, parseAliases, prepare } from "@/lib/matching/text";
import type { CatalogSkill } from "@/lib/matching/types";

export interface PickedSkill {
  skillId: string;
  required: boolean;
}
export interface NewSkill {
  name: string;
  categoryId: string;
  required: boolean;
}
interface Category {
  id: string;
  name: string;
  color: string;
}

const DESIRABLE_HINT = /(diferencia|desejav|nice to have|bonus|seria um plus|\bplus\b|preferencia)/i;
const REQUIRED_HINT = /(requisito|obrigat|requirements|must have|o que esperamos|precisamos|qualifica)/i;

/**
 * Detecta skills do catálogo na descrição e infere se são obrigatórias ou
 * desejáveis pela seção onde aparecem ("Requisitos" × "Diferenciais").
 */
function detectSkills(description: string, catalog: CatalogSkill[]): PickedSkill[] {
  let mode: "required" | "desirable" = "required";
  const lines = description.split(/\n+/).map((raw) => {
    const hint = normalize(raw); // sem acentos: "desejáveis"/"preferência" precisam casar com os padrões
    const isDesirableHeader = DESIRABLE_HINT.test(hint) && raw.length < 80;
    const isRequiredHeader = REQUIRED_HINT.test(hint) && raw.length < 80;
    if (isDesirableHeader) mode = "desirable";
    else if (isRequiredHeader) mode = "required";
    const inlineDesirable = DESIRABLE_HINT.test(hint);
    return { text: prepare(raw), desirable: mode === "desirable" || inlineDesirable };
  });

  const found: PickedSkill[] = [];
  for (const skill of catalog) {
    const terms = [skill.name, ...parseAliases(skill.aliases)];
    const hits = lines.filter((l) => countAnyTerm(l.text, terms) > 0);
    if (hits.length) found.push({ skillId: skill.id, required: hits.some((h) => !h.desirable) });
  }
  return found;
}

export function SkillPicker({
  catalog,
  categories,
  initial,
  description,
}: {
  catalog: CatalogSkill[];
  categories: Category[];
  initial: PickedSkill[];
  description: string;
}) {
  const [picked, setPicked] = useState<PickedSkill[]>(initial);
  const [newSkills, setNewSkills] = useState<NewSkill[]>([]);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState(categories[0]?.id ?? "");
  const [notice, setNotice] = useState<string | null>(null);

  const byId = useMemo(() => new Map(catalog.map((s) => [s.id, s])), [catalog]);
  const pickedIds = new Set(picked.map((p) => p.skillId));

  const toggle = (id: string) =>
    setPicked((cur) => (cur.some((p) => p.skillId === id) ? cur.filter((p) => p.skillId !== id) : [...cur, { skillId: id, required: true }]));
  const flipRequired = (id: string) =>
    setPicked((cur) => cur.map((p) => (p.skillId === id ? { ...p, required: !p.required } : p)));

  const detect = () => {
    const found = detectSkills(description, catalog).filter((f) => !pickedIds.has(f.skillId));
    setPicked((cur) => [...cur, ...found]);
    setNotice(found.length ? `${found.length} habilidade(s) detectada(s) na descrição.` : "Nenhuma nova habilidade do catálogo encontrada na descrição.");
  };

  const addNew = () => {
    const name = newName.trim();
    if (!name || !newCat) return;
    const existing = catalog.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      if (!pickedIds.has(existing.id)) toggle(existing.id);
    } else if (!newSkills.some((n) => n.name.toLowerCase() === name.toLowerCase())) {
      setNewSkills((cur) => [...cur, { name, categoryId: newCat, required: true }]);
    }
    setNewName("");
  };

  const q = query.trim().toLowerCase();
  const filtered = catalog.filter(
    (s) => !q || s.name.toLowerCase().includes(q) || s.aliases.toLowerCase().includes(q) || s.category.name.toLowerCase().includes(q),
  );
  const grouped = categories
    .map((c) => ({ ...c, skills: filtered.filter((s) => s.category.id === c.id) }))
    .filter((g) => g.skills.length);

  return (
    <div className="space-y-4">
      <input type="hidden" name="skills" value={JSON.stringify(picked)} />
      <input type="hidden" name="newSkills" value={JSON.stringify(newSkills)} />

      {/* Selecionadas */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-700">
            Selecionadas ({picked.length + newSkills.length}): clique no rótulo para alternar obrigatória/desejável
          </span>
          <button type="button" className="btn-secondary btn-sm" onClick={detect} disabled={description.trim().length < 10}>
            ✨ Detectar na descrição
          </button>
        </div>
        {notice && <p className="mb-2 text-xs text-indigo-700">{notice}</p>}
        <div className="flex min-h-11 flex-wrap gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2">
          {picked.length + newSkills.length === 0 && <span className="px-1 py-1 text-sm text-slate-400">Nenhuma habilidade selecionada</span>}
          {picked.map((p) => {
            const s = byId.get(p.skillId);
            if (!s) return null;
            return (
              <span key={p.skillId} className={`inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs font-medium ring-1 ring-inset ${badgeClass(s.category.color)}`}>
                {s.name}
                <button type="button" onClick={() => flipRequired(p.skillId)}
                  className={`ml-1 rounded-full px-1.5 py-px text-[10px] uppercase ${p.required ? "bg-slate-800 text-white" : "bg-white/80 text-slate-600 ring-1 ring-slate-300"}`}>
                  {p.required ? "obrigatória" : "desejável"}
                </button>
                <button type="button" onClick={() => toggle(p.skillId)} aria-label={`Remover ${s.name}`} className="rounded-full px-1 text-sm leading-none opacity-60 hover:opacity-100">×</button>
              </span>
            );
          })}
          {newSkills.map((n, i) => (
            <span key={n.name} className="inline-flex items-center gap-1 rounded-full bg-white py-0.5 pr-1 pl-2.5 text-xs font-medium text-slate-700 ring-1 ring-indigo-300 ring-inset">
              {n.name} <em className="text-[10px] text-indigo-600 not-italic">nova</em>
              <button type="button"
                onClick={() => setNewSkills((cur) => cur.map((x, j) => (j === i ? { ...x, required: !x.required } : x)))}
                className={`ml-1 rounded-full px-1.5 py-px text-[10px] uppercase ${n.required ? "bg-slate-800 text-white" : "bg-white text-slate-600 ring-1 ring-slate-300"}`}>
                {n.required ? "obrigatória" : "desejável"}
              </button>
              <button type="button" onClick={() => setNewSkills((cur) => cur.filter((_, j) => j !== i))} className="rounded-full px-1 text-sm leading-none opacity-60 hover:opacity-100">×</button>
            </span>
          ))}
        </div>
      </div>

      {/* Catálogo */}
      <div>
        <input className="input" placeholder="Buscar no catálogo (ex.: react, k8s, banco)…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
          {grouped.map((g) => (
            <div key={g.id}>
              <div className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">{g.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {g.skills.map((s) => {
                  const on = pickedIds.has(s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => toggle(s.id)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${
                        on ? `${badgeClass(s.category.color)} ring-2` : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"
                      }`}>
                      {on ? "✓ " : ""}{s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {grouped.length === 0 && <p className="text-sm text-slate-500">Nada encontrado. Cadastre abaixo como nova habilidade.</p>}
        </div>
      </div>

      {/* Nova habilidade inline */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input" placeholder="Nova habilidade (ex.: Svelte)" value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNew(); } }} />
        <select className="input sm:w-56" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="button" className="btn-secondary shrink-0" onClick={addNew}>Adicionar</button>
      </div>
    </div>
  );
}
