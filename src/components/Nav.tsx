"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/vagas", label: "Candidaturas", icon: "☰" },
  { href: "/empresas", label: "Empresas", icon: "◫" },
  { href: "/recrutadores", label: "Recrutadores", icon: "◎" },
  { href: "/curriculos", label: "Currículos", icon: "▤" },
  { href: "/cv-ia", label: "CV com IA", icon: "✦" },
  { href: "/habilidades", label: "Habilidades", icon: "◈" },
];

export function Nav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <aside className="sticky top-0 z-20 print:hidden border-b border-slate-200 bg-white lg:h-screen lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between gap-4 px-4 py-3 lg:block lg:px-5 lg:py-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-sm text-white">JT</span>
          <span>Job Tracker</span>
        </Link>
        <Link href="/vagas/nova" className="btn-primary btn-sm lg:mt-6 lg:flex lg:w-full lg:py-2 lg:text-sm">
          + Nova candidatura
        </Link>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:px-3">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive(l.href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span aria-hidden className="w-4 text-center text-xs opacity-70">
              {l.icon}
            </span>
            {l.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
