import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isBullet, parseCv, stripBullet } from "@/lib/cv/parse";
import { PrintButton } from "@/components/cv/PrintButton";

/**
 * O título vira o nome sugerido do PDF e não leva o sufixo do app.
 * Versões geradas (sem PDF original) usam o nome da versão, que traz vaga e empresa:
 * "CV – Desenvolvedor Fullstack – Getronics - Fulano". Uploads: "Currículo - Fulano".
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const resume = await prisma.resume.findUnique({ where: { id }, select: { text: true, name: true, filePath: true } });
  if (!resume) return { title: { absolute: "Currículo" } };
  const person = parseCv(resume.text).header[0];
  const title = resume.filePath ? `Currículo - ${person ?? resume.name}` : [resume.name, person].filter(Boolean).join(" - ");
  return { title: { absolute: title.replace(/[\\/:*?"<>|]/g, "-") } };
}

/** "Cargo: Desenvolvedor" → rótulo em negrito. */
function Line({ text }: { text: string }) {
  const m = text.match(/^([\p{L}][\p{L} /]{0,28}):\s*(.*)$/u);
  if (m) return <><strong className="font-semibold">{m[1]}:</strong> {m[2]}</>;
  return <>{text}</>;
}

function Body({ body }: { body: string }) {
  const blocks: { bullets: boolean; lines: string[] }[] = [];
  for (const line of body.split("\n")) {
    if (!line.trim()) continue;
    const bullet = isBullet(line);
    const last = blocks[blocks.length - 1];
    if (last && last.bullets === bullet) last.lines.push(line);
    else blocks.push({ bullets: bullet, lines: [line] });
  }
  return (
    <div className="space-y-1">
      {blocks.map((b, i) =>
        b.bullets ? (
          <ul key={i} className="list-disc space-y-0.5 pl-5">
            {b.lines.map((l, j) => <li key={j}><Line text={stripBullet(l)} /></li>)}
          </ul>
        ) : (
          b.lines.map((l, j) => <p key={`${i}-${j}`}><Line text={l} /></p>)
        ),
      )}
    </div>
  );
}

export default async function PrintResumePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resume = await prisma.resume.findUnique({ where: { id } });
  if (!resume) notFound();
  const cv = parseCv(resume.text);
  const [name, ...contact] = cv.header;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/curriculos" className="text-sm text-slate-500 hover:text-slate-800">← Currículos</Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">No diálogo, escolha “Salvar como PDF”. Se a URL/data ainda aparecer, desmarque “Cabeçalhos e rodapés”.</span>
          <PrintButton />
        </div>
      </div>

      <article className="print-sheet mx-auto max-w-[210mm] bg-white px-10 py-10 text-[13px] leading-relaxed text-slate-900 shadow-sm ring-1 ring-slate-200 print:max-w-none print:p-0 print:shadow-none print:ring-0">
        <header className="border-b-2 border-slate-800 pb-3">
          {/* sem letter-spacing: extratores de PDF/ATS leem letras espaçadas como "N O M E" */}
          <h1 className="text-2xl font-bold">{name}</h1>
          {contact.length > 0 && <p className="mt-1 text-xs text-slate-600">{contact.join("  ·  ")}</p>}
        </header>
        {cv.sections.map((s, i) => (
          <section key={i} className="mt-5 break-inside-avoid-page">
            <h2 className="mb-1.5 border-b border-slate-300 pb-0.5 text-xs font-bold text-slate-700">{s.title}</h2>
            <Body body={s.body} />
          </section>
        ))}
      </article>
    </div>
  );
}
