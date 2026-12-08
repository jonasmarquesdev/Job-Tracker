/**
 * Motor de aderência Currículo × Vaga — determinístico, sem dependências externas.
 *
 * Score final (0–100) = média ponderada de três dimensões:
 *   • Habilidades (60%)  — skills indexadas na vaga (obrigatórias pesam mais)
 *                           + skills do catálogo detectadas na descrição.
 *   • Palavras-chave (25%) — termos mais frequentes da descrição (visão "ATS").
 *   • Requisitos (15%)    — senioridade, anos de experiência, idioma, formação.
 * Dimensões sem dados têm o peso redistribuído entre as demais.
 */
import { statusInfo, type StatusOutcome } from "@/lib/constants";
import { countAnyTerm, normalize, parseAliases, prepare, stem, STOPWORDS, tokenize, type PreparedText } from "./text";
import type {
  CatalogSkill, Finding, KeywordResult, MatchInput, MatchResult, RequirementCheck, SkillMatch,
} from "./types";

const WEIGHTS = { required: 3, desirable: 1.5, detected: 1 } as const;
const DIMENSION_WEIGHTS = { skills: 0.6, keywords: 0.25, requirements: 0.15 } as const;

export function skillTerms(skill: Pick<CatalogSkill, "name" | "aliases">): string[] {
  return [skill.name, ...parseAliases(skill.aliases)];
}

// ---------------------------------------------------------------------------
// 1. Habilidades
// ---------------------------------------------------------------------------
function analyzeSkills(input: MatchInput, jobText: PreparedText, cvText: PreparedText): SkillMatch[] {
  const indexedIds = new Set(input.job.skills.map((s) => s.skill.id));
  const matches: SkillMatch[] = [];

  const build = (skill: CatalogSkill, source: SkillMatch["source"], required: boolean): SkillMatch => {
    const terms = skillTerms(skill);
    const resumeMentions = countAnyTerm(cvText, terms);
    const weight = source === "detected" ? WEIGHTS.detected : required ? WEIGHTS.required : WEIGHTS.desirable;
    return {
      skill,
      source,
      required,
      weight,
      jobMentions: countAnyTerm(jobText, terms),
      resumeMentions,
      strength: resumeMentions === 0 ? "missing" : resumeMentions === 1 ? "weak" : "strong",
    };
  };

  for (const js of input.job.skills) matches.push(build(js.skill, "indexed", js.required));

  // Skills do catálogo citadas na descrição mas não indexadas na vaga.
  for (const skill of input.catalog) {
    if (indexedIds.has(skill.id)) continue;
    if (countAnyTerm(jobText, skillTerms(skill)) > 0) matches.push(build(skill, "detected", false));
  }

  const order = { strong: 0, weak: 1, missing: 2 };
  return matches.sort(
    (a, b) =>
      Number(b.source === "indexed") - Number(a.source === "indexed") ||
      Number(b.required) - Number(a.required) ||
      order[a.strength] - order[b.strength] ||
      a.skill.name.localeCompare(b.skill.name),
  );
}

function skillScore(matches: SkillMatch[]): number | null {
  if (matches.length === 0) return null;
  const credit = { strong: 1, weak: 0.75, missing: 0 };
  const total = matches.reduce((s, m) => s + m.weight, 0);
  const got = matches.reduce((s, m) => s + m.weight * credit[m.strength], 0);
  return Math.round((got / total) * 100);
}

// ---------------------------------------------------------------------------
// 2. Palavras-chave (ATS)
// ---------------------------------------------------------------------------
/** Seções do anúncio que não descrevem a vaga (processo seletivo, benefícios, institucional). */
const NON_JOB_SECTION = /^(etapas do processo|etapa \d|beneficios|nossos beneficios|nossos cuidados|o que oferecemos|oferecemos|o que (voce )?(encontra|vai encontrar|ganha|recebe|tera)|o que te espera|informacoes adicionais|sobre nos|sobre a (empresa|softtek|\p{L}+$)|quem somos|conheca (mais|a|o)|tecnologia consultiva|e tem mais|modelo de trabalho|local de atuacao|carga horaria|atuacao 100|venha (se|ser|fazer)|junte se|todas as nossas (vagas|oportunidades)|importante)/u;
const JOB_SECTION = /^(requisitos|responsabilidades|atribuicoes|qualificacoes|atividades|suas principais|principais (atividades|responsabilidades)|habilidades tecnicas|hard skills|soft skills|diferenciais|desejavel|desejaveis|o que (buscamos|esperamos|voce(?! (encontra|vai encontrar|ganha|recebe|tera)))|sua missao|para isso|conhecimentos|e importante que|sera um diferencial|que possua|requirements|responsibilities|qualifications)/;

/**
 * Mantém só o que descreve a vaga. Se o anúncio tem seções reconhecíveis
 * (Requisitos, Responsabilidades…), o texto institucional anterior a elas é ignorado;
 * blocos de processo seletivo, benefícios e "sobre a empresa" são sempre removidos.
 */
/** Cabeçalhos de seção de requisitos (o que é exigido do candidato, não o que ele fará). */
const REQUIREMENT_SECTION = /^(requisitos|qualificacoes|habilidades tecnicas|hard skills|o que (buscamos|esperamos)|que possua|conhecimentos|e importante que|para isso|diferenciais|desejavel|desejaveis|sera um diferencial|requirements|qualifications)/;

/**
 * Linhas que descrevem a vaga, marcando as que estão em seções de requisitos.
 * Se o anúncio tem seções reconhecíveis (Requisitos, Responsabilidades…), o texto
 * institucional anterior a elas é ignorado; processo seletivo, benefícios e
 * "sobre a empresa" são sempre removidos.
 */
export function jobRelevantLines(description: string): { text: string; requirement: boolean }[] {
  const lines = description.split("\n");
  const heads = lines.map((line) => normalize(line.replace(/[#*_>]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ")).replace(/\s+/g, " ").trim());
  const isJobHead = (h: string) => h.length <= 60 && JOB_SECTION.test(h);
  let skipping = heads.some(isJobHead);
  let requirement = false;
  const kept: { text: string; requirement: boolean }[] = [];
  lines.forEach((line, i) => {
    if (NON_JOB_SECTION.test(heads[i])) {
      skipping = true;
      return;
    }
    if (isJobHead(heads[i])) {
      skipping = false;
      requirement = REQUIREMENT_SECTION.test(heads[i]);
    }
    if (!skipping) kept.push({ text: line, requirement });
  });
  // anúncio sem estrutura reconhecível: melhor usar tudo do que ficar sem palavras-chave
  const size = kept.reduce((s, l) => s + l.text.replace(/\s+/g, "").length, 0);
  return size < 150 ? lines.map((text) => ({ text, requirement: false })) : kept;
}

export const jobRelevantText = (description: string) => jobRelevantLines(description).map((l) => l.text).join("\n");

/** Nome da empresa e sua sigla ("Smart NX" → smart, nx, snx) não são requisitos. */
function companyTokens(company?: string | null): Set<string> {
  if (!company) return new Set();
  const words = company.split(/[\s.,\-]+/).filter(Boolean);
  const acronym = words.map((w) => (w.length <= 4 && w === w.toUpperCase() ? w : w[0])).join("");
  return new Set([...words.map(normalize), normalize(acronym), normalize(words.join(""))]);
}

/**
 * Palavras-chave = termos mais RELEVANTES da vaga (não só os mais frequentes).
 * Ranking: frequência, com peso dobrado nas seções de requisitos e bônus para
 * termos que são tecnologias do catálogo, para que "PostgreSQL" citado uma vez nos
 * requisitos não perca para "melhorias" repetido nas atividades.
 */
function analyzeKeywords(
  description: string,
  title: string,
  cvTokens: string[],
  catalog: CatalogSkill[],
  company?: string | null,
  limit = 40,
): KeywordResult[] {
  const exclude = companyTokens(company);
  const skillTokens = new Set(catalog.flatMap((s) => tokenize(skillTerms(s).join(" ")).filter((t) => t.length >= 3)));
  const freq = new Map<string, { count: number; weight: number; first: number; forms: Map<string, number> }>();

  let index = 0;
  const lines = [{ text: `${title}\n${title}`, requirement: true }, ...jobRelevantLines(description)];
  for (const line of lines) {
    // tokens em minúsculas COM acento (forma de exibição); a chave de comparação é normalizada
    for (const word of tokenize(line.text, { keepAccents: true })) {
      index++;
      const tok = normalize(word);
      if (tok.length < 3 || STOPWORDS.has(tok) || exclude.has(tok) || /^\d/.test(tok)) continue;
      const cur = freq.get(tok) ?? { count: 0, weight: 0, first: index, forms: new Map<string, number>() };
      cur.count++;
      cur.weight += line.requirement ? 2 : 1;
      cur.forms.set(word, (cur.forms.get(word) ?? 0) + 1);
      freq.set(tok, cur);
    }
  }

  // agrupa variações pelo stem, mantendo a forma mais frequente
  const byStem = new Map<string, { key: string; display: string; best: number; count: number; weight: number; first: number }>();
  for (const [key, { count, weight, first, forms }] of freq) {
    const display = [...forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const bonus = skillTokens.has(key) ? 3 : 0;
    const st = stem(key);
    const cur = byStem.get(st);
    if (!cur) byStem.set(st, { key, display, best: count, count, weight: weight + bonus, first });
    else {
      if (count > cur.best) Object.assign(cur, { key, display, best: count });
      cur.count += count;
      cur.weight += weight + bonus;
      cur.first = Math.min(cur.first, first);
    }
  }

  const cvCounts = new Map<string, number>();
  for (const t of cvTokens) cvCounts.set(t, (cvCounts.get(t) ?? 0) + 1);

  return [...byStem.entries()]
    .sort((a, b) => b[1].weight - a[1].weight || b[1].count - a[1].count || a[1].first - b[1].first)
    .slice(0, limit)
    .map(([st, { key, display, count }]) => {
      let resumeCount = 0;
      // termos curtos exigem igualdade exata ("java" ≠ "javascript"); longos aceitam variação pelo stem
      const exact = st === key;
      for (const [tok, n] of cvCounts) if (exact ? tok === key : tok.startsWith(st)) resumeCount += n;
      return { term: display, jobCount: count, resumeCount, inResume: resumeCount > 0 };
    });
}

function keywordScore(keywords: KeywordResult[]): number | null {
  if (keywords.length === 0) return null;
  const total = keywords.reduce((s, k) => s + Math.sqrt(k.jobCount), 0);
  const got = keywords.reduce((s, k) => s + (k.inResume ? Math.sqrt(k.jobCount) : 0), 0);
  return Math.round((got / total) * 100);
}

// ---------------------------------------------------------------------------
// 3. Requisitos estruturais
// ---------------------------------------------------------------------------
const SENIORITY = [
  { level: 1, label: "Júnior", re: /\b(junior|jr\.?|trainee|estagi\w*)\b/ },
  { level: 2, label: "Pleno", re: /\b(pleno|mid[\s-]?level)\b/ },
  { level: 3, label: "Sênior", re: /\b(senior|sr\.?)\b/ },
  { level: 4, label: "Especialista / Lead", re: /\b(especialista|staff|principal|tech\s*lead|lider\s*tecnic\w*|lead)\b/ },
];

function detectSeniority(text: string): (typeof SENIORITY)[number] | null {
  let found: (typeof SENIORITY)[number] | null = null;
  for (const s of SENIORITY) if (s.re.test(text) && (!found || s.level > found.level)) found = s;
  return found;
}

const LANG_LEVELS = [
  { level: 1, re: /basic\w*|basico/ },
  { level: 2, re: /intermediari\w*|intermediate/ },
  { level: 3, re: /avancad\w*|advanced|conversac\w*/ },
  { level: 4, re: /fluente|fluent|fluencia|nativ\w*|proficien\w*|c1|c2/ },
];

function englishLevel(text: string): number | null {
  const m = text.match(/(ingles|english)[^\n.;]{0,40}/g);
  if (!m) return null;
  let best = 0;
  for (const chunk of m) for (const l of LANG_LEVELS) if (l.re.test(chunk)) best = Math.max(best, l.level);
  return best; // 0 = citado sem nível
}

function looksEnglish(text: string): boolean {
  const tokens = tokenize(text);
  if (tokens.length < 40) return false;
  const en = tokens.filter((t) => ["the", "and", "with", "you", "our", "will", "experience", "of"].includes(t)).length;
  return en / tokens.length > 0.06;
}

function requiredYears(text: string): number | null {
  const re = /(\d{1,2})\s*\+?\s*(?:anos?|years?)/g;
  let max: number | null = null;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 15) max = Math.max(max ?? 0, n);
  }
  return max;
}

function resumeYears(text: string): { years: number; estimated: boolean } | null {
  const explicit = requiredYears(text);
  if (explicit) return { years: explicit, estimated: false };
  const now = new Date().getFullYear();
  const years = [...text.matchAll(/\b(19[89]\d|20[0-4]\d)\b/g)].map((m) => Number(m[1])).filter((y) => y <= now);
  if (years.length < 2) return null;
  return { years: now - Math.min(...years), estimated: true };
}

function analyzeRequirements(jobNorm: string, titleNorm: string, cvNorm: string): RequirementCheck[] {
  const checks: RequirementCheck[] = [];

  // Senioridade (o título manda; se não houver, usa a descrição)
  const jobSen = detectSeniority(titleNorm) ?? detectSeniority(jobNorm);
  if (jobSen) {
    const cvSen = detectSeniority(cvNorm);
    checks.push({
      key: "seniority",
      label: "Senioridade",
      expected: jobSen.label,
      found: cvSen?.label ?? "Não explícita no currículo",
      met: cvSen ? cvSen.level >= jobSen.level : null,
    });
  }

  // Anos de experiência
  const reqYears = requiredYears(jobNorm);
  if (reqYears) {
    const cv = resumeYears(cvNorm);
    checks.push({
      key: "years",
      label: "Tempo de experiência",
      expected: `${reqYears}+ anos`,
      found: cv ? `${cv.estimated ? "~" : ""}${cv.years} anos${cv.estimated ? " (estimado pelas datas)" : ""}` : "Não identificado",
      met: cv ? cv.years >= reqYears : null,
    });
  }

  // Inglês
  const jobEn = englishLevel(jobNorm);
  const jobInEnglish = looksEnglish(jobNorm);
  if (jobEn !== null || jobInEnglish) {
    const expectedLevel = Math.max(jobEn ?? 0, jobInEnglish ? 3 : 0);
    const cvEn = englishLevel(cvNorm);
    const names = ["citado", "básico", "intermediário", "avançado", "fluente"];
    checks.push({
      key: "english",
      label: "Inglês",
      expected: jobInEnglish && !jobEn ? "Vaga escrita em inglês (≥ avançado)" : names[expectedLevel],
      found: cvEn === null ? "Não mencionado" : names[cvEn],
      met: cvEn === null ? false : cvEn === 0 ? null : cvEn >= expectedLevel,
    });
  }

  // Formação
  if (/(graduacao|ensino superior|bacharel|formacao (superior|academica)|degree|bachelor|curso superior)/.test(jobNorm)) {
    const hasDegree = /(graduacao|bacharel|tecnolog|universidade|faculdade|bachelor|degree|engenharia|ciencia da computacao|sistemas de informacao|analise e desenvolvimento|mba|pos-graduacao|mestrado)/.test(cvNorm);
    checks.push({
      key: "education",
      label: "Formação superior",
      expected: "Citada na vaga",
      found: hasDegree ? "Formação identificada" : "Não identificada",
      met: hasDegree,
    });
  }

  return checks;
}

function requirementScore(checks: RequirementCheck[]): number | null {
  if (checks.length === 0) return null;
  const v = checks.reduce((s, c) => s + (c.met === true ? 1 : c.met === null ? 0.5 : 0), 0);
  return Math.round((v / checks.length) * 100);
}

// ---------------------------------------------------------------------------
// 4. Diagnóstico
// ---------------------------------------------------------------------------
function levelFor(score: number): MatchResult["level"] {
  if (score >= 80) return { label: "Excelente", tone: "emerald" };
  if (score >= 65) return { label: "Alta", tone: "teal" };
  if (score >= 45) return { label: "Moderada", tone: "amber" };
  if (score >= 25) return { label: "Baixa", tone: "orange" };
  return { label: "Muito baixa", tone: "rose" };
}

const names = (list: SkillMatch[], max = 6) => {
  const n = list.slice(0, max).map((m) => m.skill.name);
  return list.length > max ? `${n.join(", ")} e +${list.length - max}` : n.join(", ");
};

function buildDiagnosis(
  outcome: StatusOutcome,
  score: number,
  skills: SkillMatch[],
  keywords: KeywordResult[],
  kwScore: number | null,
  reqs: RequirementCheck[],
  hasFeedback: boolean,
) {
  const reqMissing = skills.filter((s) => s.source === "indexed" && s.required && s.strength === "missing");
  const reqWeak = skills.filter((s) => s.source === "indexed" && s.required && s.strength === "weak");
  const reqStrong = skills.filter((s) => s.source === "indexed" && s.required && s.strength === "strong");
  const desMissing = skills.filter((s) => s.source === "indexed" && !s.required && s.strength === "missing");
  const detMissing = skills.filter((s) => s.source === "detected" && s.strength === "missing");
  const matched = skills.filter((s) => s.strength !== "missing");
  const missingKw = keywords.filter((k) => !k.inResume);
  const failed = reqs.filter((r) => r.met === false);

  // ---- Gaps / pontos de atenção
  const gaps: Finding[] = [];
  if (reqMissing.length)
    gaps.push({ severity: "alta", title: "Requisitos obrigatórios ausentes", detail: `Não encontrados no currículo: ${names(reqMissing)}.` });
  for (const r of failed)
    gaps.push({
      severity: r.key === "seniority" || r.key === "years" ? "alta" : "media",
      title: `${r.label} abaixo do pedido`,
      detail: `Vaga: ${r.expected} · Currículo: ${r.found}.`,
    });
  if (reqWeak.length)
    gaps.push({ severity: "media", title: "Obrigatórios pouco evidenciados", detail: `Aparecem só uma vez: ${names(reqWeak)}. Recrutadores e ATS valorizam contexto e recorrência.` });
  if (detMissing.length)
    gaps.push({ severity: "media", title: "Tecnologias citadas na descrição e ausentes no CV", detail: `${names(detMissing, 8)}.` });
  if (desMissing.length)
    gaps.push({ severity: "baixa", title: "Diferenciais ausentes", detail: `${names(desMissing)}.` });
  if (missingKw.length >= 5)
    gaps.push({
      severity: kwScore !== null && kwScore < 50 ? "media" : "baixa",
      title: "Palavras-chave da vaga sem correspondência",
      detail: missingKw.slice(0, 10).map((k) => k.term).join(", ") + ".",
    });
  for (const r of reqs.filter((r) => r.met === null))
    gaps.push({ severity: "baixa", title: `${r.label} não evidenciada`, detail: `A vaga pede ${r.expected}; o currículo não deixa isso claro.` });

  // ---- Hipóteses
  const hypotheses: Finding[] = [];
  const positive = (title: string, detail: string) => hypotheses.push({ severity: "positivo", title, detail });

  if (reqStrong.length) positive("Stack principal alinhada", `Obrigatórios bem evidenciados: ${names(reqStrong)}.`);
  if (kwScore !== null && kwScore >= 60) positive("Boa correspondência de palavras-chave", `${kwScore}% dos termos relevantes da vaga aparecem no CV — favorece triagem por ATS.`);
  for (const r of reqs.filter((r) => r.met === true)) positive(`${r.label} compatível`, `Vaga: ${r.expected} · Currículo: ${r.found}.`);

  if (outcome === "rejected" || outcome === "closed") {
    if (reqMissing.length) hypotheses.push({ severity: "alta", title: "Filtro por requisito obrigatório", detail: `A ausência de ${names(reqMissing, 4)} provavelmente eliminou a candidatura na triagem (humana ou ATS).` });
    if (failed.some((r) => r.key === "seniority" || r.key === "years")) hypotheses.push({ severity: "alta", title: "Desalinhamento de senioridade/experiência", detail: "O nível pedido parece acima do que o currículo comunica. Mesmo com a stack certa, isso costuma pesar na triagem." });
    if (kwScore !== null && kwScore < 50) hypotheses.push({ severity: "media", title: "Baixa aderência textual (ATS)", detail: `Só ${kwScore}% das palavras-chave da vaga aparecem no CV; triagens automáticas tendem a ranquear o perfil abaixo.` });
    if (failed.some((r) => r.key === "english")) hypotheses.push({ severity: "media", title: "Idioma", detail: "A vaga exige inglês e o currículo não comunica o nível esperado." });
    if (score >= 65 && !reqMissing.length) hypotheses.push({ severity: "baixa", title: "Aderência técnica boa: causa provavelmente externa", detail: "Com score alto, os motivos prováveis são concorrência, timing (vaga já em fase final), pretensão salarial, localização/modelo, fit cultural ou vaga congelada." });
    if (!hasFeedback) hypotheses.push({ severity: "baixa", title: "Sem feedback registrado", detail: "Vale pedir um retorno ao recrutador: é a melhor forma de confirmar ou descartar estas hipóteses." });
  } else if (outcome === "advanced" || outcome === "approved") {
    if (reqMissing.length || reqWeak.length) hypotheses.push({ severity: "media", title: "Prepare-se para ser questionado", detail: `Gaps que podem surgir na entrevista: ${names([...reqMissing, ...reqWeak], 5)}. Tenha exemplos ou um plano de estudo pronto.` });
    if (score < 45) hypotheses.push({ severity: "baixa", title: "Avançou apesar de score baixo", detail: "Indício de que outros fatores (rede, indicação, fit, potencial) pesaram. Registre o que funcionou." });
  } else {
    if (reqMissing.length) hypotheses.push({ severity: "alta", title: "Risco na triagem", detail: `Faltam obrigatórios: ${names(reqMissing, 4)}.` });
    if (kwScore !== null && kwScore < 50) hypotheses.push({ severity: "media", title: "Risco de ATS", detail: `Cobertura de palavras-chave de ${kwScore}%.` });
  }

  // ---- Sugestões práticas
  const suggestions: string[] = [];
  if (reqMissing.length)
    suggestions.push(`Se você tem experiência com ${names(reqMissing, 4)}, deixe isso explícito: na seção de skills e em bullets de experiência com contexto (projeto, escala, resultado).`);
  if (reqWeak.length)
    suggestions.push(`Reforce ${names(reqWeak, 4)} com um bullet concreto ("Implementei X com ${reqWeak[0].skill.name}, reduzindo Y em Z%").`);
  if (missingKw.length)
    suggestions.push(`Use o vocabulário da vaga quando ele for verdadeiro para você: ${missingKw.slice(0, 8).map((k) => `"${k.term}"`).join(", ")}. ATS e recrutadores buscam correspondência literal.`);
  if (failed.some((r) => r.key === "seniority") || reqs.some((r) => r.key === "seniority" && r.met === null))
    suggestions.push("Explicite a senioridade no título/resumo do CV e evidencie escopo: decisões técnicas, liderança, mentoria, impacto no negócio.");
  if (reqs.some((r) => r.key === "years" && r.met !== true))
    suggestions.push("Deixe claras as datas (mês/ano) de cada experiência ou escreva \"X anos de experiência com ...\" no resumo.");
  if (reqs.some((r) => r.key === "english" && r.met !== true))
    suggestions.push("Informe o nível de inglês de forma objetiva (ex.: \"Inglês avançado — reuniões diárias com time internacional\").");

  const jobCats = new Map<string, number>();
  for (const s of skills) jobCats.set(s.skill.category.name, (jobCats.get(s.skill.category.name) ?? 0) + s.weight);
  const topCat = [...jobCats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (score < 45 && topCat)
    suggestions.push(`Para vagas semelhantes, considere uma versão do currículo focada em ${topCat}, ou priorize vagas com score acima de 60%.`);
  if (outcome === "rejected" && !hasFeedback)
    suggestions.push("Registre qualquer feedback recebido no campo abaixo para cruzar com esta análise.");
  if (suggestions.length === 0)
    suggestions.push("O currículo está bem alinhado. Foque em quantificar resultados e preparar exemplos (método STAR) para as entrevistas.");

  // ---- Manchete
  const st = (n: number) => `${n} ${n === 1 ? "obrigatório ausente" : "obrigatórios ausentes"}`;
  let headline: string;
  if (outcome === "rejected" || outcome === "closed")
    headline = reqMissing.length || failed.length
      ? `Hipótese principal: gaps de requisitos (${reqMissing.length ? st(reqMissing.length) : failed.map((f) => f.label.toLowerCase()).join(", ")}).`
      : score >= 65
        ? "Aderência técnica boa: a não aprovação provavelmente teve causas fora do currículo."
        : "Aderência parcial: a soma de pequenos gaps pode ter pesado na triagem.";
  else if (outcome === "advanced" || outcome === "approved")
    headline = `Você avançou com aderência ${levelFor(score).label.toLowerCase()} (${matched.length} habilidades em comum). Use os gaps como roteiro de preparação.`;
  else
    headline = score >= 65
      ? "Boas chances técnicas na triagem."
      : reqMissing.length
        ? `Chance reduzida: ${st(reqMissing.length)}.`
        : "Chances moderadas: ajustar palavras-chave pode ajudar.";

  return { gaps, hypotheses, suggestions, headline };
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------
export function analyzeMatch(input: MatchInput): MatchResult {
  const jobFull = `${input.job.title}\n${input.job.description}`;
  const jobText = prepare(jobFull);
  const cvText = prepare(input.resumeText);
  const cvNorm = normalize(input.resumeText);

  const skills = analyzeSkills(input, jobText, cvText);
  const keywords = analyzeKeywords(input.job.description, input.job.title, tokenize(input.resumeText), input.catalog, input.job.companyName);
  const requirements = analyzeRequirements(normalize(jobFull), normalize(input.job.title), cvNorm);

  const breakdown = {
    skills: skillScore(skills),
    keywords: keywordScore(keywords),
    requirements: requirementScore(requirements),
  };

  let wSum = 0;
  let acc = 0;
  for (const k of Object.keys(DIMENSION_WEIGHTS) as (keyof typeof DIMENSION_WEIGHTS)[]) {
    const v = breakdown[k];
    if (v === null) continue;
    wSum += DIMENSION_WEIGHTS[k];
    acc += DIMENSION_WEIGHTS[k] * v;
  }
  const score = wSum === 0 ? 0 : Math.round(acc / wSum);

  // cobertura por categoria
  const catMap = new Map<string, { name: string; color: string; total: number; matched: number }>();
  for (const s of skills) {
    const c = catMap.get(s.skill.category.id) ?? { name: s.skill.category.name, color: s.skill.category.color, total: 0, matched: 0 };
    c.total++;
    if (s.strength !== "missing") c.matched++;
    catMap.set(s.skill.category.id, c);
  }

  const outcome = statusInfo(input.job.status).outcome;
  const diagnosis = buildDiagnosis(outcome, score, skills, keywords, breakdown.keywords, requirements, Boolean(input.job.feedback?.trim()));

  return {
    score,
    level: levelFor(score),
    breakdown,
    skills,
    byCategory: [...catMap.values()].sort((a, b) => b.total - a.total),
    keywords,
    requirements,
    outcome,
    ...diagnosis,
  };
}

/** Atalho usado no dashboard/listagens: só o número. */
export function quickScore(input: MatchInput): number {
  return analyzeMatch(input).score;
}
