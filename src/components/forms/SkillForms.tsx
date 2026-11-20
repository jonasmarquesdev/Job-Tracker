"use client";

import { useActionState } from "react";
import { createCategory, createSkill } from "@/actions/skills";
import { CATEGORY_COLORS } from "@/lib/constants";
import { badgeClass } from "@/lib/colors";
import { FieldError } from "@/components/ui";
import { SubmitButton } from "@/components/buttons";

export function SkillForm({ categories }: { categories: { id: string; name: string }[] }) {
  const [state, action] = useActionState(createSkill, {});
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label" htmlFor="skill-name">Nome</label>
        <input id="skill-name" name="name" className="input" placeholder="Ex.: Svelte" />
        <FieldError errors={state.errors?.name} />
      </div>
      <div>
        <label className="label" htmlFor="skill-cat">Categoria</label>
        <select id="skill-cat" name="categoryId" className="input">
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <FieldError errors={state.errors?.categoryId} />
      </div>
      <div>
        <label className="label" htmlFor="skill-aliases">Sinônimos</label>
        <input id="skill-aliases" name="aliases" className="input" placeholder="sveltejs, sveltekit" />
      </div>
      <SubmitButton>Adicionar</SubmitButton>
      {state.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
    </form>
  );
}

export function CategoryForm() {
  const [state, action] = useActionState(createCategory, {});
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label" htmlFor="cat-name">Nome</label>
        <input id="cat-name" name="name" className="input" placeholder="Ex.: Mobile" />
        <FieldError errors={state.errors?.name} />
      </div>
      <fieldset>
        <legend className="label">Cor</legend>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_COLORS.map((c, i) => (
            <label key={c} className={`cursor-pointer rounded-full px-2 py-0.5 text-xs ring-1 ring-inset has-checked:ring-2 has-checked:ring-slate-800 ${badgeClass(c)}`}>
              <input type="radio" name="color" value={c} defaultChecked={i === 0} className="sr-only" />
              {c}
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitButton>Criar categoria</SubmitButton>
      {state.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
    </form>
  );
}
