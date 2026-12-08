"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/validation";
import { CHANNELS, DIRECTIONS, RELATIONSHIPS } from "@/lib/constants";
import { toDateInput, toDateTimeLocal } from "@/lib/format";
import { FieldError } from "@/components/ui";
import { submitWithoutReset } from "./useFormSubmit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

/**
 * Registra um contato com o recrutador. Relação e próximo follow-up vêm
 * preenchidos com os valores atuais e são atualizados junto com a interação.
 */
export function InteractionForm({
  action,
  jobs,
  relationship,
  nextFollowUp,
}: {
  action: Action;
  jobs: { id: string; label: string }[];
  relationship: string;
  nextFollowUp: Date | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const e = state.errors ?? {};

  // depois de salvar, limpa o resumo (os defaults já refletem os dados revalidados)
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} onSubmit={submitWithoutReset(formAction)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="direction">Quem escreveu</label>
          <select id="direction" name="direction" className="input" defaultValue="OUT">
            {DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="channel">Canal</label>
          <input id="channel" name="channel" className="input" list="channels" defaultValue="LinkedIn" required />
          <datalist id="channels">{CHANNELS.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <div>
          <label className="label" htmlFor="occurredAt">Quando</label>
          <input id="occurredAt" name="occurredAt" type="datetime-local" className="input" defaultValue={toDateTimeLocal()} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="summary">Resumo *</label>
        <textarea id="summary" name="summary" rows={3} className="input" required
          placeholder="O que foi dito, combinado ou perguntado…" />
        <FieldError errors={e.summary} />
      </div>
      {jobs.length > 0 && (
        <div>
          <label className="label" htmlFor="jobId">Sobre a vaga</label>
          <select id="jobId" name="jobId" className="input" defaultValue="">
            <option value="">— Networking (sem vaga) —</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
          </select>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="i-relationship">Relação agora</label>
          <select id="i-relationship" name="relationship" className="input" defaultValue={relationship}>
            {RELATIONSHIPS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="i-nextFollowUp">Retomar contato em</label>
          <input id="i-nextFollowUp" name="nextFollowUp" type="date" className="input" defaultValue={toDateInput(nextFollowUp)} />
          <FieldError errors={e.nextFollowUp} />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary btn-sm" disabled={pending}>{pending ? "Salvando…" : "Registrar contato"}</button>
        {state.message && !pending && (
          <span className={`text-xs ${state.ok ? "text-emerald-700" : "text-rose-600"}`}>{state.message}{state.ok && " ✓"}</span>
        )}
      </div>
    </form>
  );
}
