import "server-only";

// API do DeepSeek: formato compatível com a OpenAI (POST /chat/completions)
const BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-v4-pro"; // alternativa mais rápida/barata: deepseek-flash
const TIMEOUT_MS = 180_000;

export type ChatResult = { ok: true; content: string } | { ok: false; error: string };

interface ChatCompletion {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  error?: { message?: string };
}

const PHONE_RE = /(\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s.]?\d{4}/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

/** Telefone e e-mail não saem da máquina: viram marcadores e são restaurados na resposta. */
export function maskContacts(text: string) {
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

/** Uma chamada ao DeepSeek com mensagens de sistema + usuário. Erros viram mensagens amigáveis. */
export async function chatDeepSeek(opts: {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  tag?: string;
}): Promise<ChatResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "Nenhuma chave configurada. Cole sua chave em DEEPSEEK_API_KEY no arquivo .env.local (raiz do projeto) e reinicie o npm run dev.",
    };
  }
  const tag = `[${opts.tag ?? "deepseek"}]`;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_MODEL,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxTokens ?? 8000, // inclui o raciocínio interno do modelo
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
        stream: false,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error(tag, error);
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, error: timeout ? "O DeepSeek demorou demais para responder. Tente novamente." : "Sem conexão com a API do DeepSeek." };
  }

  const data = (await res.json().catch(() => ({}))) as ChatCompletion;
  if (!res.ok) {
    console.error(tag, res.status, data.error?.message);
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
  const content = (choice?.message?.content ?? "").trim();
  if (!content) return { ok: false, error: "A resposta veio vazia. Tente novamente." };
  return { ok: true, content };
}

/** Extrai o objeto JSON da resposta (tolera cercas ```json). */
export function parseJsonReply<T>(content: string): T | null {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(content.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
