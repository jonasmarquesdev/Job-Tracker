"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { CATEGORY_COLORS } from "@/lib/constants";
import { str, type FormState } from "@/lib/validation";

const cleanAliases = (raw: string) =>
  raw
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .join(", ");

export async function createCategory(_: FormState, fd: FormData): Promise<FormState> {
  const name = str(fd, "name").trim();
  const color = str(fd, "color");
  if (name.length < 2) return { errors: { name: ["Informe o nome da categoria"] } };
  if (await prisma.skillCategory.findUnique({ where: { name } })) return { errors: { name: ["Categoria já existe"] } };
  const max = await prisma.skillCategory.aggregate({ _max: { sortOrder: true } });
  await prisma.skillCategory.create({
    data: {
      name,
      color: (CATEGORY_COLORS as readonly string[]).includes(color) ? color : "slate",
      sortOrder: (max._max.sortOrder ?? 0) + 1,
    },
  });
  revalidatePath("/habilidades");
  return { ok: true, message: "Categoria criada" };
}

export async function createSkill(_: FormState, fd: FormData): Promise<FormState> {
  const name = str(fd, "name").trim();
  const categoryId = str(fd, "categoryId");
  if (!name) return { errors: { name: ["Informe a habilidade"] } };
  if (!categoryId) return { errors: { categoryId: ["Escolha a categoria"] } };
  if (await prisma.skill.findUnique({ where: { name } })) return { errors: { name: ["Habilidade já cadastrada"] } };
  await prisma.skill.create({ data: { name, categoryId, aliases: cleanAliases(str(fd, "aliases")) } });
  revalidatePath("/habilidades");
  return { ok: true, message: `"${name}" adicionada` };
}

export async function updateSkill(id: string, fd: FormData) {
  await prisma.skill.update({
    where: { id },
    data: {
      aliases: cleanAliases(str(fd, "aliases")),
      categoryId: str(fd, "categoryId") || undefined,
    },
  });
  revalidatePath("/habilidades");
}

export async function deleteSkill(id: string) {
  await prisma.skill.delete({ where: { id } });
  revalidatePath("/habilidades");
}

export async function deleteCategory(id: string) {
  const count = await prisma.skill.count({ where: { categoryId: id } });
  if (count > 0) return; // a UI só exibe o botão para categorias vazias
  await prisma.skillCategory.delete({ where: { id } });
  revalidatePath("/habilidades");
}
