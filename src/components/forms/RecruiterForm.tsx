"use client";

import { useActionState } from "react";
import type { Recruiter } from "@prisma/client";
import type { FormState } from "@/lib/validation";
import { RELATIONSHIPS } from "@/lib/constants";
import { toDateInput } from "@/lib/format";
import { FieldError } from "@/components/ui";
import { submitWithoutReset } from "./useFormSubmit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export function RecruiterForm({
  action,
  recruiter,
  companies,
  defaultCompanyId,
}: {
  action: Action;
  recruiter?: Recruiter;
  companies: { id: string; name: string }[];
  defaultCompanyId?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const e = state.errors ?? {};

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Nome *</label>
          <input id="name" name="name" className="input" defaultValue={recruiter?.name} required />
          <FieldError errors={e.name} />
        </div>
        <div>
          <label className="label" htmlFor="companyId">Empresa</label>
          <select id="companyId" name="companyId" className="input" defaultValue={recruiter?.companyId ?? defaultCompanyId ?? ""}>
            <option value="">— Consultoria / sem empresa —</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="role">Cargo / título</label>
        <input id="role" name="role" className="input" defaultValue={recruiter?.role ?? ""} placeholder="Tech Recruiter, Talent Acquisition, Headhunter…" />
      </div>
      <div>
        <label className="label" htmlFor="linkedinUrl">Perfil no LinkedIn</label>
        <input id="linkedinUrl" name="linkedinUrl" type="url" className="input" defaultValue={recruiter?.linkedinUrl ?? ""} placeholder="https://www.linkedin.com/in/…" />
        <FieldError errors={e.linkedinUrl} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" className="input" defaultValue={recruiter?.email ?? ""} />
          <FieldError errors={e.email} />
        </div>
        <div>
          <label className="label" htmlFor="phone">Telefone / WhatsApp</label>
          <input id="phone" name="phone" className="input" defaultValue={recruiter?.phone ?? ""} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="relationship">Relação</label>
          <select id="relationship" name="relationship" className="input" defaultValue={recruiter?.relationship ?? "COLD"}>
            {RELATIONSHIPS.map((r) => <option key={r.value} value={r.value}>{r.label} — {r.hint}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="nextFollowUp">Retomar contato em</label>
          <input id="nextFollowUp" name="nextFollowUp" type="date" className="input" defaultValue={toDateInput(recruiter?.nextFollowUp)} />
          <FieldError errors={e.nextFollowUp} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="notes">Observações</label>
        <textarea id="notes" name="notes" rows={3} className="input" defaultValue={recruiter?.notes ?? ""}
          placeholder="Que tipo de vaga ela recruta, preferências, como conheceu…" />
      </div>

      {state.message && <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-rose-600"}`}>{state.message}</p>}

      <button className="btn-primary" disabled={pending}>
        {pending ? "Salvando…" : recruiter ? "Salvar alterações" : "Cadastrar contato"}
      </button>
    </form>
  );
}
