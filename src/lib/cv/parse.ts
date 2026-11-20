/**
 * Parser heurístico de currículo em texto (extraído de PDF ou gerado pelo otimizador).
 * Convenções: 1ª linha = nome; linhas até o 1º título = contato; títulos de seção
 * são linhas curtas em MAIÚSCULAS; bullets começam com • ou -.
 */
import { normalize } from "@/lib/matching/text";

export interface CvSection {
  title: string;
  body: string;
}
export interface ParsedCv {
  header: string[];
  sections: CvSection[];
}

export type SectionKind = "objetivo" | "resumo" | "habilidades" | "experiencia" | "formacao" | "outros" | "idiomas" | "final";

const BULLET = /^\s*[•●▪◦\-–*]\s+/;
export const isBullet = (line: string) => BULLET.test(line);
export const stripBullet = (line: string) => line.replace(BULLET, "").trim();

export function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 60 || isBullet(t)) return false;
  const letters = t.replace(/[^\p{L}]/gu, "");
  return letters.length >= 3 && letters === letters.toUpperCase() && !/[.;,]$/.test(t);
}

/**
 * Junta linhas quebradas pelo PDF: se a linha anterior é longa (quebra de largura),
 * não termina em pontuação e a atual não é bullet nem "Rótulo:", são a mesma frase.
 */
function reflow(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    const prev = out[out.length - 1];
    const isLabel = /^[\p{Lu}][\p{L} ]{0,24}:/u.test(line);
    if (prev && prev.length >= 60 && !isBullet(line) && !isHeading(line) && !isLabel && !/[.:;!?]$/.test(prev)) {
      out[out.length - 1] = `${prev} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out;
}

export function parseCv(text: string): ParsedCv {
  const lines = reflow(text.replace(/\r/g, "").split("\n"));
  const first = lines.findIndex((l) => l.trim() !== "");
  const header: string[] = [];
  const sections: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;

  lines.forEach((line, i) => {
    if (i > first && isHeading(line)) {
      current = { title: line.trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (line) {
      header.push(line);
    }
  });

  return {
    header,
    sections: sections.map((s) => ({
      title: s.title,
      body: s.lines.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
    })),
  };
}

export function sectionKind(title: string): SectionKind {
  const t = normalize(title);
  if (/objetivo|cargo pretendido|objective/.test(t)) return "objetivo";
  if (/resumo|perfil|sobre mim|summary|apresentacao/.test(t)) return "resumo";
  if (/habilidade|competencia|skill|tecnologia|conhecimentos tecnicos|stack/.test(t)) return "habilidades";
  if (/experiencia|historico profissional|carreira|experience/.test(t)) return "experiencia";
  if (/formacao|educacao|escolaridade|academic|education/.test(t)) return "formacao";
  if (/idioma|language|lingua/.test(t)) return "idiomas";
  if (/observa|informacoes adicionais/.test(t)) return "final";
  return "outros";
}

export const SECTION_ORDER: Record<SectionKind, number> = {
  objetivo: 1,
  resumo: 2,
  habilidades: 3,
  experiencia: 4,
  formacao: 5,
  outros: 6,
  idiomas: 7,
  final: 8,
};
