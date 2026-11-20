import Link from "next/link";
import { badgeClass, barClass } from "@/lib/colors";
import { statusInfo } from "@/lib/constants";

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-block text-sm text-slate-500 hover:text-slate-800">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ title, actions, children, className = "" }: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Badge({ color = "slate", children, className = "" }: { color?: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeClass(color)} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = statusInfo(status);
  return <Badge color={s.color}>{s.label}</Badge>;
}

export function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function BarRow({ label, value, max, color = "indigo", suffix }: {
  label: React.ReactNode;
  value: number;
  max: number;
  color?: string;
  suffix?: string;
}) {
  const width = max === 0 ? 0 : Math.max(2, Math.round((value / max) * 100));
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
      <div className="truncate text-slate-700">{label}</div>
      <div className="h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${barClass(color)}`} style={{ width: `${width}%` }} />
      </div>
      <div className="w-14 text-right text-xs text-slate-500 tabular-nums">
        {value}
        {suffix}
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <h3 className="font-medium text-slate-900">{title}</h3>
      {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const TONE_STROKE: Record<string, string> = {
  emerald: "stroke-emerald-500",
  teal: "stroke-teal-500",
  amber: "stroke-amber-500",
  orange: "stroke-orange-500",
  rose: "stroke-rose-500",
};

/** Anel de progresso para o score de aderência. */
export function ScoreRing({ score, tone, size = 120 }: { score: number; tone: string; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`Aderência ${score}%`}>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-slate-100" />
      <circle
        cx="60" cy="60" r={r} fill="none" strokeWidth="10" strokeLinecap="round"
        className={TONE_STROKE[tone] ?? "stroke-indigo-500"}
        strokeDasharray={`${(score / 100) * c} ${c}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="58" textAnchor="middle" className="fill-slate-900 text-[26px] font-semibold">{score}%</text>
      <text x="60" y="78" textAnchor="middle" className="fill-slate-500 text-[11px]">aderência</text>
    </svg>
  );
}

const SCORE_PILL: Record<string, string> = {
  emerald: "bg-emerald-100 text-emerald-800",
  teal: "bg-teal-100 text-teal-800",
  amber: "bg-amber-100 text-amber-800",
  orange: "bg-orange-100 text-orange-800",
  rose: "bg-rose-100 text-rose-800",
};

export function ScorePill({ score, tone }: { score: number; tone: string }) {
  return (
    <span className={`inline-flex min-w-12 justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${SCORE_PILL[tone] ?? ""}`}>
      {score}%
    </span>
  );
}

export function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="field-error">{errors[0]}</p>;
}
