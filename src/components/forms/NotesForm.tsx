"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { submitWithoutReset } from "./useFormSubmit";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export function NotesForm({ action, personalNotes, feedback }: { action: Action; personalNotes: string | null; feedback: string | null }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-3">
      <div>
        <label className="label" htmlFor="feedback">Feedback recebido da empresa</label>
        <textarea id="feedback" name="feedback" rows={4} className="input" defaultValue={feedback ?? ""}
          placeholder="Ex.: “Buscamos alguém com mais experiência em Kubernetes”" />
      </div>
      <div>
        <label className="label" htmlFor="personalNotes">Anotações pessoais</label>
        <textarea id="personalNotes" name="personalNotes" rows={4} className="input" defaultValue={personalNotes ?? ""}
          placeholder="Perguntas da entrevista, contatos, impressões…" />
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary btn-sm" disabled={pending}>{pending ? "Salvando…" : "Salvar anotações"}</button>
        {state.message && !pending && <span className="text-xs text-emerald-700">{state.message} ✓</span>}
      </div>
    </form>
  );
}
