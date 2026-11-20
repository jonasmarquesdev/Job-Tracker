"use client";

import { useActionState, useState } from "react";
import { JOB_STATUSES, PLATFORMS } from "@/lib/constants";
import { toDateTimeLocal } from "@/lib/format";
import type { FormState } from "@/lib/validation";
import type { CatalogSkill } from "@/lib/matching/types";
import { FieldError } from "@/components/ui";
import { SkillPicker, type PickedSkill } from "./SkillPicker";
import { submitWithoutReset } from "./useFormSubmit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export interface JobFormDefaults {
  companyId?: string;
  title?: string;
  status?: string;
  platform?: string;
  url?: string | null;
  description?: string;
  appliedAt?: Date;
  personalNotes?: string | null;
  feedback?: string | null;
  skills?: PickedSkill[];
}

export function JobForm({
  action,
  companies,
  catalog,
  categories,
  defaults = {},
  submitLabel = "Salvar candidatura",
}: {
  action: Action;
  companies: { id: string; name: string }[];
  catalog: CatalogSkill[];
  categories: { id: string; name: string; color: string }[];
  defaults?: JobFormDefaults;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [companyMode, setCompanyMode] = useState<"existing" | "new">(companies.length === 0 ? "new" : "existing");
  const [description, setDescription] = useState(defaults.description ?? "");
  const e = state.errors ?? {};

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-6">
      <input type="hidden" name="companyMode" value={companyMode} />

      {/* Empresa */}
      <fieldset className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <legend className="text-sm font-semibold text-slate-900">1. Empresa</legend>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
            {(["existing", "new"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setCompanyMode(m)} disabled={m === "existing" && companies.length === 0}
                className={`rounded-md px-3 py-1.5 transition disabled:opacity-40 ${companyMode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>
                {m === "existing" ? "Empresa cadastrada" : "+ Nova empresa"}
              </button>
            ))}
          </div>
        </div>
        {companyMode === "existing" ? (
          <div>
            <label className="label" htmlFor="companyId">Empresa *</label>
            <select id="companyId" name="companyId" className="input" defaultValue={defaults.companyId ?? ""}>
              <option value="" disabled>Selecione…</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <FieldError errors={e.companyId} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="companyName">Nome da empresa *</label>
              <input id="companyName" name="companyName" className="input" />
              <FieldError errors={e.companyName} />
            </div>
            <div>
              <label className="label" htmlFor="companyLinkedin">LinkedIn da empresa</label>
              <input id="companyLinkedin" name="companyLinkedin" type="url" className="input" placeholder="https://www.linkedin.com/company/…" />
              <FieldError errors={e.companyLinkedin} />
            </div>
          </div>
        )}
      </fieldset>

      {/* Vaga */}
      <fieldset className="card space-y-4 p-5">
        <legend className="text-sm font-semibold text-slate-900">2. Vaga e candidatura</legend>
        <div>
          <label className="label" htmlFor="title">Título da vaga *</label>
          <input id="title" name="title" className="input" defaultValue={defaults.title} placeholder="Desenvolvedor(a) Full Stack Pleno" />
          <FieldError errors={e.title} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="status">Status *</label>
            <select id="status" name="status" className="input" defaultValue={defaults.status ?? "APPLIED"}>
              {JOB_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="platform">Site / plataforma *</label>
            <input id="platform" name="platform" className="input" list="platforms" defaultValue={defaults.platform ?? "LinkedIn"} />
            <datalist id="platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
            <FieldError errors={e.platform} />
          </div>
          <div>
            <label className="label" htmlFor="appliedAt">Data e hora *</label>
            <input id="appliedAt" name="appliedAt" type="datetime-local" className="input"
              defaultValue={toDateTimeLocal(defaults.appliedAt ?? new Date())} />
            <FieldError errors={e.appliedAt} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="url">Link da vaga</label>
          <input id="url" name="url" type="url" className="input" defaultValue={defaults.url ?? ""} placeholder="https://…" />
          <FieldError errors={e.url} />
        </div>
        <div>
          <label className="label" htmlFor="description">Descrição completa *</label>
          <textarea id="description" name="description" rows={10} className="input font-mono text-[13px]"
            value={description} onChange={(ev) => setDescription(ev.target.value)}
            placeholder="Cole aqui a descrição completa: responsabilidades, requisitos, diferenciais…" />
          <FieldError errors={e.description} />
        </div>
      </fieldset>

      {/* Skills */}
      <fieldset className="card space-y-3 p-5">
        <legend className="text-sm font-semibold text-slate-900">3. Habilidades e tecnologias exigidas</legend>
        <SkillPicker catalog={catalog} categories={categories} initial={defaults.skills ?? []} description={description} />
      </fieldset>

      {/* Notas */}
      <fieldset className="card grid gap-4 p-5 sm:grid-cols-2">
        <legend className="text-sm font-semibold text-slate-900 sm:col-span-2">4. Anotações (opcional)</legend>
        <div>
          <label className="label" htmlFor="personalNotes">Anotações pessoais</label>
          <textarea id="personalNotes" name="personalNotes" rows={3} className="input" defaultValue={defaults.personalNotes ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="feedback">Feedback recebido</label>
          <textarea id="feedback" name="feedback" rows={3} className="input" defaultValue={defaults.feedback ?? ""} />
        </div>
      </fieldset>

      {state.message && <p className="text-sm text-rose-600">{state.message}</p>}
      <div className="flex justify-end gap-2">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Salvando…" : submitLabel}</button>
      </div>
    </form>
  );
}
