import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="glass-card-neon w-full rounded-3xl p-8">
        <p className="font-display text-5xl font-extrabold text-[#ff2d95]">404</p>
        <h1 className="mt-3 font-display text-xl font-bold text-white">Página não encontrada</h1>
        <p className="mt-2 text-sm text-white/70">
          O link pode ter expirado ou sido substituído por um novo convite.
        </p>
        <Link
          href="/"
          className="btn-neon-pink mt-6 inline-flex w-full items-center justify-center rounded-2xl px-5 py-3 text-sm"
        >
          Voltar para o Dartfy
        </Link>
      </div>
    </main>
  );
}
