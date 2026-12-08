const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });

export const formatDateTime = (d: Date) => dateTimeFmt.format(d);
export const formatDate = (d: Date) => dateFmt.format(d);

/** Converte Date → valor aceito por <input type="date"> (dia local). */
export function toDateInput(d: Date | null | undefined): string {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Situação de um follow-up em relação a hoje. */
export function followUpState(d: Date | null, now = new Date()): { label: string; tone: "rose" | "amber" | "sky" | "slate" } | null {
  if (!d) return null;
  const day = (x: Date) => Math.floor(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 86_400_000);
  const diff = day(d) - day(now);
  if (diff < 0) return { label: `atrasado ${-diff} dia(s)`, tone: "rose" };
  if (diff === 0) return { label: "hoje", tone: "amber" };
  if (diff <= 7) return { label: `em ${diff} dia(s)`, tone: "sky" };
  return { label: formatDate(d), tone: "slate" };
}

/** Converte Date → valor aceito por <input type="datetime-local"> (horário local). */
export function toDateTimeLocal(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export const pct = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 100));
