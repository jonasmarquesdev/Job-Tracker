"use client";

import { useActionState } from "react";
import { uploadResume } from "@/actions/resumes";
import { FieldError } from "@/components/ui";
import { SubmitButton } from "@/components/buttons";

export function ResumeUpload() {
  const [state, formAction] = useActionState(uploadResume, {});
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="label" htmlFor="file">Arquivo PDF *</label>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required
          className="block w-full text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100" />
        <FieldError errors={state.errors?.file} />
      </div>
      <div>
        <label className="label" htmlFor="name">Nome da versão</label>
        <input id="name" name="name" className="input" placeholder="Ex.: CV Backend 2026 v2 (padrão: nome do arquivo)" />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="active" defaultChecked className="size-4 rounded border-slate-300 accent-indigo-600" />
        Definir como currículo ativo
      </label>
      <SubmitButton pendingText="Extraindo texto…">Enviar currículo</SubmitButton>
      {state.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
    </form>
  );
}
