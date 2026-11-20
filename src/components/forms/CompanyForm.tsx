"use client";

import { useActionState } from "react";
import type { Company } from "@prisma/client";
import type { FormState } from "@/lib/validation";
import { FieldError } from "@/components/ui";
import { submitWithoutReset } from "./useFormSubmit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export function CompanyForm({ action, company }: { action: Action; company?: Company }) {
  const [state, formAction, pending] = useActionState(action, {});
  const isEdit = Boolean(company);

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-4">
      <div>
        <label className="label" htmlFor="name">Nome da empresa *</label>
        <input id="name" name="name" className="input" defaultValue={company?.name} required />
        <FieldError errors={state.errors?.name} />
      </div>
      <div>
        <label className="label" htmlFor="linkedinUrl">Página do LinkedIn</label>
        <input
          id="linkedinUrl" name="linkedinUrl" type="url" className="input"
          placeholder="https://www.linkedin.com/company/…" defaultValue={company?.linkedinUrl ?? ""}
        />
        <FieldError errors={state.errors?.linkedinUrl} />
      </div>
      <div>
        <label className="label" htmlFor="notes">Observações</label>
        <textarea id="notes" name="notes" rows={3} className="input" defaultValue={company?.notes ?? ""}
          placeholder="Cultura, contatos, benefícios, impressões…" />
      </div>

      {state.message && (
        <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-rose-600"}`}>{state.message}</p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {isEdit ? (
          <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar alterações"}</button>
        ) : (
          <>
            <button className="btn-primary" name="intent" value="job" disabled={pending}>
              {pending ? "Salvando…" : "Salvar e cadastrar vaga →"}
            </button>
            <button className="btn-secondary" name="intent" value="save" disabled={pending}>Só salvar empresa</button>
          </>
        )}
      </div>
    </form>
  );
}
