"use server";

import { prisma } from "@/lib/prisma";
import { getCatalog, jobInclude } from "@/lib/queries";
import { analyzeJob } from "@/lib/analysis";

export type AiCvResult = { ok: true; text: string } | { ok: false; error: string };

// API do DeepSeek: formato compatível com a OpenAI (POST /chat/completions)
const BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-v4-pro"; // alternativa mais rápida/barata: deepseek-flash
const TIMEOUT_MS = 180_000;

const SYSTEM_PROMPT = `Você é um especialista em recrutamento de tecnologia no Brasil e em currículos otimizados para ATS (Gupy, LinkedIn, Kenoby etc.).

Sua tarefa: reescrever o currículo do candidato para uma vaga específica, maximizando a correspondência com as palavras-chave da vaga SEM inventar nada.

Regras de veracidade (obrigatórias):
- Use somente fatos presentes no currículo original ou nas habilidades que o candidato confirmou explicitamente.
- Nunca invente empresas, cargos, datas, formações, certificações, projetos, métricas ou números. Se o original não tem números, não crie porcentagens.
- Não acrescente tecnologias que não estejam no currículo original nem na lista de confirmadas, mesmo que a vaga peça. A lista "ausentes e não confirmadas" existe exatamente para você NÃO usá-las.
- Você pode: reformular frases, usar o vocabulário exato da vaga para descrever o que o candidato de fato fez, reordenar seções e bullets, destacar o que é mais relevante, converter datas para MM/AAAA e números por extenso em dígitos, e remover dados pessoais desaconselhados (estado civil, idade).
- Mantenha exatamente os marcadores [TELEFONE] e [EMAIL] onde estiverem no contato.

Formato de saída (texto puro, sem markdown, sem comentários antes ou depois):
- Linha 1: nome do candidato. Linhas seguintes: contato (cidade/UF, telefone, e-mail, links), uma informação por linha.
- Títulos de seção em MAIÚSCULAS, sozinhos na linha, nesta ordem quando houver conteúdo: OBJETIVO, RESUMO PROFISSIONAL, HABILIDADES TÉCNICAS, EXPERIÊNCIA PROFISSIONAL, FORMAÇÃO, IDIOMAS, INFORMAÇÕES ADICIONAIS.
- Itens de lista começam com "• ".
- Em cada experiência: "Cargo — Empresa (Cidade/UF) | MM/AAAA – MM/AAAA" numa linha, seguido dos bullets de atividades.
- HABILIDADES TÉCNICAS agrupadas por tipo, ex.: "• Back-end: PHP, Yii, APIs REST".
- Uma linha em branco entre seções. Máximo de 2 páginas (~4.500 caracteres).`;

const PHONE_RE = /(\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s.]?\d{4}/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

/** Telefone e e-mail não saem da máquina: viram marcadores e são restaurados na resposta. */
function maskContacts(text: string) {
  const phones = text.match(PHONE_RE) ?? [];
  const emails = text.match(EMAIL_RE) ?? [];
  return {
    masked: text.replace(EMAIL_RE, "[EMAIL]").replace(PHONE_RE, "[TELEFONE]"),
    restore: (out: string) =>
      out
        .replace(/\[TELEFONE\]/g, phones[0] ?? "")
        .replace(/\[EMAIL\]/g, emails[0] ?? "")
        .replace(/^.*:\s*$/gm, (l) => (/(telefone|e-?mail)/i.test(l) ? "" : l)), // rótulo sem valor
  };
}

interface ChatCompletion {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  error?: { message?: string };
}

/**
 * Gera uma versão do currículo ATIVO otimizada para a vaga, usando o DeepSeek.
 * O currículo é sempre lido do banco (versão ativa); do cliente vêm só as
 * habilidades que o usuário confirmou possuir e o nível de inglês.
 */
export async function generateCvWithAI(input: {
  jobId: string;
  confirmedSkills: string[];
  english: string;
}): Promise<AiCvResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "Nenhuma chave configurada. Cole sua chave em DEEPSEEK_API_KEY no arquivo .env.local (raiz do projeto) e reinicie o npm run dev.",
    };
  }

  const [resume, job, catalog] = await Promise.all([
    prisma.resume.findFirst({ where: { isActive: true } }),
    prisma.job.findUnique({ where: { id: input.jobId }, include: jobInclude }),
    getCatalog(),
  ]);
  if (!resume) return { ok: false, error: "Nenhum currículo ativo. Defina um na aba Currículos." };
  if (!job) return { ok: false, error: "Vaga não encontrada." };

  const analysis = analyzeJob(job, resume.text, catalog);
  const confirmed = new Set(input.confirmedSkills);
  const notConfirmed = analysis.skills
    .filter((s) => s.strength === "missing" && !confirmed.has(s.skill.name))
    .map((s) => s.skill.name);
  const required = job.skills.filter((s) => s.required).map((s) => s.skill.name);
  const desirable = job.skills.filter((s) => !s.required).map((s) => s.skill.name);
  const { masked, restore } = maskContacts(resume.text);

  const userMessage = `<curriculo_original>
${masked}
</curriculo_original>

<vaga>
Título: ${job.title}
Empresa: ${job.company.name}

${job.description}
</vaga>

<habilidades_da_vaga>
Obrigatórias: ${required.join(", ") || "(não indexadas)"}
Desejáveis: ${desirable.join(", ") || "(nenhuma)"}
</habilidades_da_vaga>

<palavras_chave_da_vaga>
${analysis.keywords.map((k) => k.term).join(", ")}
</palavras_chave_da_vaga>

<habilidades_confirmadas_pelo_candidato>
${input.confirmedSkills.join(", ") || "(nenhuma além das que já estão no currículo)"}
</habilidades_confirmadas_pelo_candidato>

<ausentes_e_nao_confirmadas>
${notConfirmed.join(", ") || "(nenhuma)"}
</ausentes_e_nao_confirmadas>
${input.english ? `\nNível de inglês informado pelo candidato: ${input.english}\n` : ""}
Reescreva o currículo para esta vaga seguindo todas as regras.`;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        temperature: 0.4, // baixa: fidelidade ao original > criatividade
        max_tokens: 8000, // inclui o raciocínio interno do modelo, além do currículo
        stream: false,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error("[generateCvWithAI]", error);
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, error: timeout ? "O DeepSeek demorou demais para responder. Tente novamente." : "Sem conexão com a API do DeepSeek." };
  }

  const data = (await res.json().catch(() => ({}))) as ChatCompletion;
  if (!res.ok) {
    console.error("[generateCvWithAI]", res.status, data.error?.message);
    const byStatus: Record<number, string> = {
      401: "Chave inválida. Confira o DEEPSEEK_API_KEY no .env.local.",
      402: "Saldo insuficiente na conta do DeepSeek. Adicione créditos em platform.deepseek.com.",
      422: "Parâmetros recusados pela API. Confira o DEEPSEEK_MODEL no .env.local.",
      429: "Limite de requisições atingido. Aguarde um pouco e tente de novo.",
    };
    return { ok: false, error: byStatus[res.status] ?? `Erro da API do DeepSeek (${res.status}). Tente novamente.` };
  }

  const choice = data.choices?.[0];
  if (choice?.finish_reason === "length") return { ok: false, error: "A resposta foi cortada por tamanho. Tente novamente." };
  const raw = choice?.message?.content ?? "";
  const text = restore(raw.replace(/^```[a-z]*\n?|```$/gm, "").trim()).replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 200) return { ok: false, error: "A resposta veio vazia ou incompleta. Tente novamente." };
  return { ok: true, text };
}
