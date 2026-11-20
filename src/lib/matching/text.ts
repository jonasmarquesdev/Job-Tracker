/**
 * Utilitários de texto do motor de match: normalização, contagem de termos
 * com fronteiras "inteligentes" (C#, C++, Node.js, .NET) e tokenização.
 */

/** minúsculas + remove acentos ("Programação" → "programacao"). */
export function normalize(input: string): string {
  return input.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Remove apenas acentos, preservando maiúsculas (para termos curtos como "Go", "R"). */
function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const regexCache = new Map<string, RegExp>();

/**
 * Regex de um termo com fronteiras que consideram + # . como parte do termo:
 * "java" não casa em "javascript"; "c" não casa em "c#"; "net" não casa em "asp.net".
 * Termos alfanuméricos com até 2 caracteres ("Go", "R") são sensíveis a maiúsculas
 * para reduzir falsos positivos.
 */
function termRegex(term: string): { re: RegExp; caseSensitive: boolean } {
  const trimmed = term.trim();
  const caseSensitive = /^[a-z0-9]{1,2}$/i.test(trimmed);
  const key = caseSensitive ? `cs:${trimmed}` : normalize(trimmed);
  let re = regexCache.get(key);
  if (!re) {
    const body = escapeRegex(caseSensitive ? stripAccents(trimmed) : normalize(trimmed)).replace(/\s+/g, "[\\s\\-_/]*");
    re = new RegExp(`(?<![\\p{L}\\p{N}+#.])${body}(?![\\p{L}\\p{N}+#])`, "gu");
    regexCache.set(key, re);
  }
  return { re, caseSensitive };
}

/** Texto pré-processado para buscas repetidas. */
export interface PreparedText {
  raw: string; // sem acentos, com maiúsculas
  norm: string; // normalizado
}

export function prepare(text: string): PreparedText {
  const raw = stripAccents(text);
  return { raw, norm: raw.toLowerCase() };
}

/** Conta ocorrências do termo no texto. */
export function countTerm(text: PreparedText, term: string): number {
  if (!term.trim()) return 0;
  const { re, caseSensitive } = termRegex(term);
  re.lastIndex = 0;
  return (caseSensitive ? text.raw : text.norm).match(re)?.length ?? 0;
}

const anyRegexCache = new Map<string, RegExp>();

/**
 * Conta ocorrências de qualquer um dos termos (nome + aliases) sem dupla contagem:
 * todos viram uma única regex com alternância (termos mais longos primeiro), então
 * "react.js" conta 1 vez, e não 1× "react.js" + 1× "react".
 * Termos curtos sensíveis a maiúsculas ("Go") são contados à parte.
 */
export function countAnyTerm(text: PreparedText, terms: string[]): number {
  const unique = [...new Set(terms.map((t) => t.trim()).filter(Boolean))];
  const shortCs = unique.filter((t) => /^[a-z0-9]{1,2}$/i.test(t));
  const normal = unique.filter((t) => !shortCs.includes(t)).map(normalize).sort((a, b) => b.length - a.length);

  let total = shortCs.reduce((s, t) => s + countTerm(text, t), 0);
  if (normal.length) {
    const key = normal.join("\u0000");
    let re = anyRegexCache.get(key);
    if (!re) {
      const alt = normal.map((t) => escapeRegex(t).replace(/\s+/g, "[\\s\\-_/]*")).join("|");
      re = new RegExp(`(?<![\\p{L}\\p{N}+#.])(?:${alt})(?![\\p{L}\\p{N}+#])`, "gu");
      anyRegexCache.set(key, re);
    }
    re.lastIndex = 0;
    total += text.norm.match(re)?.length ?? 0;
  }
  return total;
}

export function parseAliases(aliases: string): string[] {
  return aliases
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
}

/** Tokens normalizados (letras/dígitos, + # preservados). */
export function tokenize(text: string, opts: { keepAccents?: boolean } = {}): string[] {
  const clean = text.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+/gi, " ");
  const base = opts.keepAccents ? clean.toLowerCase() : normalize(clean);
  // hífen interno faz parte do termo: back-end, full-stack, end-to-end
  return base.match(/[\p{L}\p{N}][\p{L}\p{N}+#]*(?:-[\p{L}\p{N}]+)*/gu) ?? [];
}

/** Stem leve para comparar variações (microsserviço/microsserviços, escalável/escaláveis). */
export function stem(token: string): string {
  return token.length > 6 ? token.slice(0, Math.max(6, token.length - 3)) : token;
}

// Stopwords PT/EN + jargão genérico de anúncios de vagas, que não diferencia candidatos.
export const STOPWORDS = new Set(
  `a o e de da do das dos em no na nos nas um uma uns umas para por com sem sob sobre entre
   que se ao aos as os ou mas como mais menos muito muita muitos muitas ja nao sim seu sua seus
   suas nosso nossa nossos nossas voce voces ele ela eles elas isso esse essa este esta estes estas
   aquele aquela tambem ter tem sera ser sao foi estar esta estao pelo pela pelos pelas cada qual
   quais onde quando ate apos desde todo toda todos todas outro outra outros outras bem alem
   via etc venha vem esperamos espera buscando busca construir consumo ser sera serao possuir possui buscamos procuramos queremos oferecemos estamos sendo
   vaga vagas empresa empresas time times equipe equipes area areas pessoa pessoas profissional
   profissionais candidato candidatos candidata oportunidade oportunidades trabalho trabalhar
   atuar atuacao atividades responsabilidades requisitos requisito diferencial diferenciais
   desejavel desejaveis obrigatorio obrigatorios conhecimento conhecimentos experiencia
   experiencias vivencia habilidade habilidades capacidade nivel beneficios beneficio salario
   vale refeicao alimentacao plano saude odontologico remoto hibrido presencial modelo contrato
   clt pj horario dia dias ano anos mes meses semana local regiao brasil sao paulo
   novo nova novos novas grande grandes melhor melhores forma junto dentro fora parte partir
   ambiente cultura mercado cliente clientes projeto projetos produto produtos solucao solucoes
   sistema sistemas aplicacao aplicacoes desenvolvimento desenvolver desenvolvedor desenvolvedora
   the and or of to in on for with without by at from as is are be will you your we our us they
   this that these those an a it its not can have has must should would about into within across
   job role position team teams company candidate experience years year knowledge skills skill
   ability strong good great work working looking join help build including plus nice who what
   etc ensure using use based new well other more such per
   nocao nocoes basico basica basicos basicas introdutorio intermediario avancado solido solida
   familiaridade dominio interesse interessa contato vontade facilidade disposicao abertura
   aqui ali somos seja sejam fazer faca feito tudo nada sempre alguem pra gente juntos junte
   chega perto importa talento talentos prosperar crescer crescimento carreira sucesso
   etapa etapas processo processos seletivo seletivos entrevista entrevistas desafio desafios
   cadastro proposta contratacao admissao inscricao candidatar candidate gestor gestores
   realizar realizando apoiar apoio participar participacao garantir contribuir colaborar
   utilizar utilizando atuando auxiliar evoluir evolucao manter implementar aplicar seguir
   orientacao bancos banco boas boa praticas pratica relacionados relacionadas principais
   adicionais informacoes fundamentos inclusive inclusiva inclusivas diversidade pcd deficiencia
   incluindo qualquer acompanhado minimo maximo horas necessario necessarios necessaria conclusao
   qualificacao qualificacoes atribuicao atribuicoes possua possuir afins existentes internos externos
   escrever criar executar definidos definido profundo melhorar contribuindo remota aderente organizado
   especialidade relacionadas acompanhamento`.split(/\s+/),
);
