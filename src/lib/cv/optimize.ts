/**
 * Otimizador de currículo para uma vaga — determinístico e honesto:
 * só reorganiza e destaca o que JÁ está no currículo, e inclui habilidades
 * ausentes apenas quando o usuário confirma que as possui.
 *
 * Transformações:
 *  • Objetivo = título da vaga (limpo)
 *  • Resumo: números por extenso → dígitos ("dois anos" → "2 anos", melhor para ATS)
 *    + linha de destaque com as tecnologias do CV que a vaga pede
 *  • Seção de habilidades técnicas agrupada por categoria (relevantes à vaga primeiro)
 *  • Experiência: bullets mais aderentes à vaga sobem dentro de cada experiência
 *  • Idiomas: nível de inglês explícito quando a vaga pede
 *  • Ordem de seções padronizada (objetivo → resumo → habilidades → experiência → formação…)
 */
import { analyzeMatch, skillTerms, type CatalogSkill, type MatchInput, type MatchResult } from "@/lib/matching";
import { countAnyTerm, normalize, prepare } from "@/lib/matching/text";
import { isBullet, parseCv, SECTION_ORDER, sectionKind, type SectionKind } from "./parse";

export type Relevance = "required" | "desirable" | "detected" | "none";

export interface SkillOption {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  relevance: Relevance;
}

export interface DraftSection {
  id: string;
  kind: SectionKind;
  title: string;
  body: string;
  original: string;
  changes: string[];
}

export interface Draft {
  header: string[];
  sections: DraftSection[];
  skillsTitle: string;
  extraSkills: string;
  cvSkills: SkillOption[];
  missing: SkillOption[];
  englishRequired: boolean;
  englishInCv: boolean;
  missingKeywords: string[];
  baseline: MatchResult;
}

export interface ComposeState {
  header: string[];
  sections: DraftSection[];
  skillsTitle: string;
  extraSkills: string;
  skills: SkillOption[]; // selecionadas (do CV + confirmadas)
  highlight: boolean;
  english: string; // "" = não alterar
}

const REL_ORDER: Record<Relevance, number> = { required: 0, desirable: 1, detected: 2, none: 3 };

const NUMBER_WORDS: Record<string, string> = {
  um: "1", uma: "1", dois: "2", duas: "2", tres: "3", quatro: "4", cinco: "5",
  seis: "6", sete: "7", oito: "8", nove: "9", dez: "10",
};

export function numbersToDigits(text: string): string {
  return text.replace(/\b(um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez)(\s+)(anos?|meses|m[eê]s)\b/gi, (m, word: string, sp: string, unit: string) => {
    const n = NUMBER_WORDS[normalize(word)];
    return n ? `${n}${sp}${unit}` : m;
  });
}

/** "Desenvolvedor(a) PHP Júnior (Remoto)" → "Desenvolvedor PHP Júnior"; "DESENVOLVEDOR PHP" → "Desenvolvedor PHP". */
export function cleanJobTitle(title: string): string {
  return title
    .replace(/\((a|o|as|os|e)\)/gi, "")
    .replace(/\([^)]*\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 4 && w === w.toUpperCase() && /\p{L}/u.test(w) ? w[0] + w.slice(1).toLowerCase() : w))
    .join(" ")
    .replace(/\s+-\s*$/, "")
    .trim();
}

const joinPt = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;

/** Sobe, dentro de cada bloco de bullets, os que mencionam termos da vaga (ordem estável). */
function reorderBullets(body: string, termGroups: string[][]): { body: string; moved: number } {
  const lines = body.split("\n");
  const score = (line: string) => {
    const t = prepare(line);
    return termGroups.reduce((s, terms) => s + (countAnyTerm(t, terms) > 0 ? 1 : 0), 0);
  };
  // bullet "cabeçalho" (ex.: "• Empresa X" seguido de "Cargo: …") encerra o bloco
  const isHeaderBullet = (i: number) => isBullet(lines[i]) && i + 1 < lines.length && lines[i + 1].trim() !== "" && !isBullet(lines[i + 1]);

  let moved = 0;
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (isBullet(lines[i]) && !isHeaderBullet(i)) {
      const run: string[] = [];
      while (i < lines.length && isBullet(lines[i]) && !isHeaderBullet(i)) run.push(lines[i++]);
      const sorted = run.map((l, idx) => ({ l, idx, s: score(l) })).sort((a, b) => b.s - a.s || a.idx - b.idx);
      sorted.forEach((x, pos) => { if (x.idx !== pos) moved++; });
      out.push(...sorted.map((x) => x.l));
    } else {
      out.push(lines[i++]);
    }
  }
  return { body: out.join("\n"), moved };
}

export function buildDraft(input: { resumeText: string; job: MatchInput["job"]; catalog: CatalogSkill[] }): Draft {
  const { resumeText, job, catalog } = input;
  const baseline = analyzeMatch({ job, resumeText, catalog });
  const parsed = parseCv(resumeText);
  const cvText = prepare(resumeText);

  const relevanceOf = new Map<string, Relevance>();
  for (const m of baseline.skills) relevanceOf.set(m.skill.id, m.source === "detected" ? "detected" : m.required ? "required" : "desirable");

  const toOption = (s: CatalogSkill): SkillOption => ({
    id: s.id, name: s.name, categoryId: s.category.id, categoryName: s.category.name, relevance: relevanceOf.get(s.id) ?? "none",
  });

  const cvSkills = catalog.filter((s) => countAnyTerm(cvText, skillTerms(s)) > 0).map(toOption);
  const missing = baseline.skills
    .filter((m) => m.strength === "missing")
    .map((m) => toOption(m.skill))
    .sort((a, b) => REL_ORDER[a.relevance] - REL_ORDER[b.relevance]);

  // termos da vaga para priorizar bullets
  const termGroups = [
    ...baseline.skills.map((m) => skillTerms(m.skill)),
    ...baseline.keywords.map((k) => [k.term]),
  ];

  let skillsTitle = "HABILIDADES TÉCNICAS";
  let extraSkills = "";
  const sections: DraftSection[] = [];
  parsed.sections.forEach((s, i) => {
    const kind = sectionKind(s.title);
    if (kind === "habilidades") {
      // a seção de habilidades é regenerada; o conteúdo original vira "outras habilidades"
      skillsTitle = s.title.toUpperCase();
      extraSkills = [extraSkills, s.body].filter(Boolean).join("\n");
      return;
    }
    const sec: DraftSection = { id: `s${i}`, kind, title: s.title.toUpperCase(), body: s.body, original: s.body, changes: [] };
    if (kind === "objetivo") {
      const target = cleanJobTitle(job.title);
      if (normalize(sec.body) !== normalize(target)) {
        sec.body = target;
        sec.changes.push("Objetivo alinhado ao título da vaga");
      }
    }
    if (kind === "resumo" || kind === "experiencia") {
      const digits = numbersToDigits(sec.body);
      if (digits !== sec.body) {
        sec.body = digits;
        sec.changes.push("Números por extenso convertidos em dígitos (ATS)");
      }
    }
    if (kind === "experiencia") {
      const r = reorderBullets(sec.body, termGroups);
      if (r.moved > 0) {
        sec.body = r.body;
        sec.changes.push("Atividades mais aderentes à vaga movidas para o topo");
      }
    }
    sections.push(sec);
  });

  if (!sections.some((s) => s.kind === "objetivo")) {
    sections.push({ id: "new-objetivo", kind: "objetivo", title: "OBJETIVO", body: cleanJobTitle(job.title), original: "", changes: ["Seção criada com o título da vaga"] });
  }
  if (!sections.some((s) => s.kind === "resumo")) {
    sections.push({ id: "new-resumo", kind: "resumo", title: "RESUMO PROFISSIONAL", body: "", original: "", changes: ["Seção criada: escreva 2–3 linhas sobre você"] });
  }

  const english = baseline.requirements.find((r) => r.key === "english");

  return {
    header: parsed.header,
    sections,
    skillsTitle,
    extraSkills,
    cvSkills,
    missing,
    englishRequired: Boolean(english),
    englishInCv: english ? english.met !== false : true,
    missingKeywords: baseline.keywords.filter((k) => !k.inResume).map((k) => k.term),
    baseline,
  };
}

/** Linha "Tecnologias alinhadas à vaga: …" com as skills relevantes selecionadas. */
export function highlightLine(skills: SkillOption[]): string {
  const relevant = skills
    .filter((s) => s.relevance !== "none")
    .sort((a, b) => REL_ORDER[a.relevance] - REL_ORDER[b.relevance])
    .slice(0, 10)
    .map((s) => s.name);
  return relevant.length ? `Principais tecnologias e competências alinhadas à vaga: ${joinPt(relevant)}.` : "";
}

export function skillsBody(skills: SkillOption[], extra: string): string {
  const groups = new Map<string, { name: string; items: SkillOption[] }>();
  for (const s of skills) {
    const g = groups.get(s.categoryId) ?? { name: s.categoryName, items: [] };
    g.items.push(s);
    groups.set(s.categoryId, g);
  }
  const lines = [...groups.values()]
    .map((g) => ({ ...g, best: Math.min(...g.items.map((i) => REL_ORDER[i.relevance])) }))
    .sort((a, b) => a.best - b.best)
    .map((g) => `• ${g.name}: ${g.items.sort((a, b) => REL_ORDER[a.relevance] - REL_ORDER[b.relevance]).map((i) => i.name).join(", ")}`);
  const extraLines = extra.split("\n").map((l) => l.trim()).filter(Boolean);
  return [...lines, ...extraLines].join("\n");
}

function withEnglish(body: string, level: string): string {
  const line = `• Inglês: ${level}`;
  const lines = body ? body.split("\n") : [];
  const idx = lines.findIndex((l) => /ingl[eê]s|english/i.test(l));
  if (idx >= 0) {
    // mantém outros idiomas citados na mesma linha (ex.: "Inglês intermediário · Espanhol básico")
    const others = lines[idx].split(/[·|;]/).filter((p) => !/ingl[eê]s|english/i.test(p)).map((p) => p.trim()).filter(Boolean);
    lines.splice(idx, 1, line, ...others.map((o) => (isBullet(o) ? o : `• ${o}`)));
  } else {
    lines.push(line);
  }
  return lines.join("\n");
}

/** Monta o texto final do currículo a partir do estado do editor. */
export function composeCv(state: ComposeState): string {
  const sections = state.sections.map((s) => ({ ...s }));

  if (state.highlight) {
    const res = sections.find((s) => s.kind === "resumo");
    const line = highlightLine(state.skills);
    if (res && line) res.body = [res.body.trim(), line].filter(Boolean).join("\n");
  }

  if (state.english) {
    const lang = sections.find((s) => s.kind === "idiomas");
    if (lang) lang.body = withEnglish(lang.body, state.english);
    else sections.push({ id: "new-idiomas", kind: "idiomas", title: "IDIOMAS", body: `• Inglês: ${state.english}`, original: "", changes: [] });
  }

  const skills = skillsBody(state.skills, state.extraSkills);
  if (skills) sections.push({ id: "skills", kind: "habilidades", title: state.skillsTitle, body: skills, original: "", changes: [] });

  const ordered = sections
    .map((s, i) => ({ s, i }))
    .sort((a, b) => SECTION_ORDER[a.s.kind] - SECTION_ORDER[b.s.kind] || a.i - b.i)
    .map(({ s }) => s)
    .filter((s) => s.body.trim());

  return [state.header.join("\n"), ...ordered.map((s) => `${s.title.toUpperCase()}\n${s.body.trim()}`)].join("\n\n").trim();
}
