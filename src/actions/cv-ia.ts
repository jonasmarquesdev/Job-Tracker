"use server";

import { prisma } from "@/lib/prisma";
import { chatDeepSeek, maskContacts, parseJsonReply } from "@/lib/deepseek";
import { parseCv } from "@/lib/cv/parse";

// =============================================================================
//  Aba "CV com IA": fluxo em 2 chamadas ao DeepSeek sobre o currículo ATIVO.
//   Etapa 1 (analyzeForJob): 1) entrevista  2) triagem de 10s do recrutador
//                            3) o que a vaga repete e o CV não mostra
//   Etapa 2 (buildCvForJob): 4) verbo + o que fez + resultado  5) corta clichês
//                            6) resumo + "Sobre você" da Gupy  7) revisão de veracidade
//  Dados sensíveis (nome/contato) nunca são reescritos: o cabeçalho do CV ativo
//  é reaproveitado literalmente e telefone/e-mail nem chegam à API.
// =============================================================================

export interface JobInput {
  title: string;
  description: string;
}

export interface CvAnalysis {
  recruiter: { verdict: string; discardReasons: string[] };
  gaps: { term: string; detail: string }[];
  questions: string[];
}
export type AnalysisResult = ({ ok: true } & CvAnalysis) | { ok: false; error: string };

export interface CvBuild {
  cv: string;
  summary: string;
  aboutYou: string;
  removedCliches: string[];
  review: { removed: string[]; warnings: string[] };
}
export type BuildResult = ({ ok: true } & CvBuild) | { ok: false; error: string };

const BASE_RULES = `Você é um recrutador sênior de tecnologia no Brasil e especialista em currículos para ATS (Gupy, LinkedIn, Kenoby).

Regras de veracidade (obrigatórias, valem para tudo):
- Use somente fatos do currículo original ou das respostas do candidato na entrevista.
- Nunca invente empresas, cargos, datas, formações, certificações, projetos, tecnologias, métricas ou números.
- Empresas, cargos e datas das experiências devem ser mantidos EXATAMENTE como no original (pode só padronizar datas para MM/AAAA).
- Os marcadores [TELEFONE] e [EMAIL] substituem dados de contato; mantenha-os se precisar citá-los.
- Responda sempre em português do Brasil e somente com um objeto json válido, sem texto antes ou depois.`;

function jobBlock(job: JobInput) {
  return `<vaga>\nTítulo: ${job.title.trim()}\n\n${job.description.trim()}\n</vaga>`;
}

async function loadActiveResume() {
  return prisma.resume.findFirst({ where: { isActive: true } });
}

function validateJob(job: JobInput): string | null {
  if (job.title.trim().length < 3) return "Informe o título da vaga.";
  if (job.description.trim().length < 80) return "Cole a descrição completa da vaga (pelo menos alguns parágrafos).";
  return null;
}

const strings = (v: unknown, max = 20): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()).slice(0, max) : [];

// -----------------------------------------------------------------------------
// Etapa 1 — entrevista, triagem do recrutador e lacunas
// -----------------------------------------------------------------------------
const ANALYSIS_PROMPT = `${BASE_RULES}

Tarefa (3 partes):
1. TRIAGEM: leia o currículo como um recrutador com 200 currículos na mesa, que passa 10 segundos procurando motivo para descartar. Dê um veredito curto e direto e liste os motivos concretos de descarte que você encontrou (o que salta aos olhos negativamente, o que falta no primeiro terço da página, o que é vago).
2. LACUNAS: compare com a vaga. Liste o que o anúncio repete ou enfatiza (requisitos, responsabilidades, termos, contexto de negócio) e o currículo NÃO mostra ou mostra fraco. Para cada um, explique em uma frase o que falta.
3. ENTREVISTA: faça até 10 perguntas ao candidato para descobrir resultados e fatos que ele provavelmente esqueceu de escrever: números (volume, usuários, tempo, custo, %), impacto no negócio, escopo, responsabilidades reais, e evidências das lacunas acima. Cada pergunta deve citar a experiência/empresa a que se refere e ser respondível em poucas linhas. Priorize o que mais aumenta a aderência à vaga.

Formato json:
{"recruiter":{"verdict":"...","discardReasons":["..."]},"gaps":[{"term":"...","detail":"..."}],"questions":["..."]}`;

export async function analyzeForJob(job: JobInput): Promise<AnalysisResult> {
  const invalid = validateJob(job);
  if (invalid) return { ok: false, error: invalid };
  const resume = await loadActiveResume();
  if (!resume) return { ok: false, error: "Nenhum currículo ativo. Defina um na aba Currículos." };

  const { masked } = maskContacts(resume.text);
  const reply = await chatDeepSeek({
    system: ANALYSIS_PROMPT,
    user: `<curriculo>\n${masked}\n</curriculo>\n\n${jobBlock(job)}\n\nFaça a triagem, as lacunas e as perguntas. Responda em json.`,
    temperature: 0.5,
    json: true,
    tag: "analyzeForJob",
  });
  if (!reply.ok) return reply;

  const data = parseJsonReply<Partial<CvAnalysis>>(reply.content);
  if (!data) return { ok: false, error: "A IA não respondeu no formato esperado. Tente novamente." };
  const questions = strings(data.questions, 10);
  if (questions.length === 0) return { ok: false, error: "A IA não gerou perguntas. Tente novamente." };

  return {
    ok: true,
    recruiter: {
      verdict: typeof data.recruiter?.verdict === "string" ? data.recruiter.verdict.trim() : "",
      discardReasons: strings(data.recruiter?.discardReasons, 10),
    },
    gaps: Array.isArray(data.gaps)
      ? data.gaps
          .filter((g): g is { term: string; detail: string } => typeof g?.term === "string")
          .map((g) => ({ term: g.term.trim(), detail: typeof g.detail === "string" ? g.detail.trim() : "" }))
          .slice(0, 15)
      : [],
    questions,
  };
}

// -----------------------------------------------------------------------------
// Etapa 2 — reescrita, resumo, "Sobre você" e revisão final
// -----------------------------------------------------------------------------
const BUILD_PROMPT = `${BASE_RULES}

Tarefa: montar o currículo do candidato para a vaga, otimizado para ATS, usando o currículo original + as respostas da entrevista + a análise de lacunas.

Passos obrigatórios:
A. Reescreva CADA tópico de experiência no formato: verbo de ação no passado + o que fez (com o vocabulário exato da vaga, quando verdadeiro) + resultado/impacto. Use números somente se estiverem no original ou nas respostas. Se não houver resultado conhecido, termine com o efeito concreto da entrega (sem inventar métrica).
B. Corte adjetivos e expressões genéricas que serviriam para qualquer pessoa ("proativo", "trabalho em equipe", "comunicativo", "dinâmico", "focado em resultados", "apaixonado por", "perfil analítico", "facilidade de aprendizado", "resiliente" etc.). Liste em removedCliches os que você cortou.
C. Escreva um RESUMO PROFISSIONAL de 3 a 5 linhas para esta vaga (cargo-alvo, anos/tipo de experiência, principais tecnologias pedidas pela vaga que o candidato tem, 1 ou 2 resultados reais).
D. Escreva o texto "Sobre você" para a Gupy, em primeira pessoa, tom natural, até ~900 caracteres, conectando a experiência real do candidato ao que a vaga pede. Sem clichês.
E. REVISÃO FINAL: releia o currículo gerado frase por frase contra o original e as respostas. Remova tudo que o candidato não fez ou que não pode ser comprovado pelas fontes. Em review.removed, liste o que você removeu nessa revisão; em review.warnings, liste afirmações que estão no CV mas que o candidato deve conferir (ex.: interpretações de respostas vagas).

Formato do campo "cv" (texto puro, sem markdown, SEM nome e SEM contato: o cabeçalho é inserido pelo sistema):
- Títulos de seção em MAIÚSCULAS, sozinhos na linha, nesta ordem quando houver conteúdo: OBJETIVO, RESUMO PROFISSIONAL, HABILIDADES TÉCNICAS, EXPERIÊNCIA PROFISSIONAL, FORMAÇÃO, IDIOMAS, INFORMAÇÕES ADICIONAIS.
- OBJETIVO: uma linha com o título da vaga.
- Itens de lista começam com "• ".
- Em cada experiência: "Cargo — Empresa (Cidade/UF) | MM/AAAA – MM/AAAA" numa linha (cargo e empresa idênticos ao original), seguido dos bullets.
- Se o original agrupa vários cargos na mesma empresa (ex.: estágio → efetivo) com uma única lista de atividades, mantenha agrupado: uma linha por cargo, do mais recente ao mais antigo, e UMA lista de bullets abaixo. Nunca repita o mesmo bullet em dois cargos.
- Não repita nome, contato, links (LinkedIn, GitHub, portfólio) nem cidade no corpo: já estão no cabeçalho.
- HABILIDADES TÉCNICAS agrupadas por tipo, ex.: "• Back-end: PHP, Yii, APIs REST". Só tecnologias do original ou das respostas.
- Uma linha em branco entre seções. Máximo ~4.500 caracteres.

Formato json:
{"cv":"...","summary":"(o mesmo resumo da seção RESUMO PROFISSIONAL)","aboutYou":"...","removedCliches":["..."],"review":{"removed":["..."],"warnings":["..."]}}`;

export async function buildCvForJob(input: {
  job: JobInput;
  analysis: CvAnalysis;
  answers: { question: string; answer: string }[];
}): Promise<BuildResult> {
  const invalid = validateJob(input.job);
  if (invalid) return { ok: false, error: invalid };
  const resume = await loadActiveResume();
  if (!resume) return { ok: false, error: "Nenhum currículo ativo. Defina um na aba Currículos." };

  const { masked, restore } = maskContacts(resume.text);
  const answered = input.answers.filter((a) => a.answer.trim());
  const interview = answered.length
    ? answered.map((a, i) => `P${i + 1}: ${a.question}\nR: ${a.answer.trim()}`).join("\n\n")
    : "(o candidato não respondeu às perguntas — não acrescente resultados novos)";
  const gaps = input.analysis.gaps.map((g) => `- ${g.term}: ${g.detail}`).join("\n") || "(nenhuma)";
  const discard = input.analysis.recruiter.discardReasons.map((r) => `- ${r}`).join("\n") || "(nenhum)";

  const reply = await chatDeepSeek({
    system: BUILD_PROMPT,
    user: `<curriculo_original>
${masked}
</curriculo_original>

${jobBlock(input.job)}

<entrevista_com_o_candidato>
${interview}
</entrevista_com_o_candidato>

<lacunas_vaga_x_curriculo>
${gaps}
</lacunas_vaga_x_curriculo>

<motivos_de_descarte_na_triagem>
${discard}
</motivos_de_descarte_na_triagem>

Monte o currículo seguindo os passos A a E. Lacunas sem evidência no original nem nas respostas devem continuar de fora. Responda em json.`,
    temperature: 0.3,
    maxTokens: 12000,
    json: true,
    tag: "buildCvForJob",
  });
  if (!reply.ok) return reply;

  const data = parseJsonReply<Partial<CvBuild>>(reply.content);
  if (!data || typeof data.cv !== "string") return { ok: false, error: "A IA não respondeu no formato esperado. Tente novamente." };

  // Cabeçalho (nome + contato) vem literalmente do CV ativo: a IA nunca o reescreve.
  const header = parseCv(resume.text).header.join("\n");
  const body = restore(data.cv.replace(/^```[a-z]*\n?|```$/gm, "").trim()).replace(/\n{3,}/g, "\n\n").trim();
  if (body.length < 200) return { ok: false, error: "O currículo veio vazio ou incompleto. Tente novamente." };

  return {
    ok: true,
    cv: `${header}\n\n${body}`.trim(),
    summary: typeof data.summary === "string" ? restore(data.summary.trim()) : "",
    aboutYou: typeof data.aboutYou === "string" ? restore(data.aboutYou.trim()) : "",
    removedCliches: strings(data.removedCliches, 30),
    review: { removed: strings(data.review?.removed, 30), warnings: strings(data.review?.warnings, 30) },
  };
}
