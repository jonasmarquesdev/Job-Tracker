import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <h1 className="text-lg font-semibold">Página não encontrada</h1>
      <p className="mt-1 text-sm text-slate-500">O registro pode ter sido excluído.</p>
      <Link href="/" className="btn-primary mt-4">Voltar ao dashboard</Link>
    </div>
  );
}
