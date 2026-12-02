import Link from "next/link";

/**
 * Página específica dedicada à imagem de Workflow do Dartfy (AppWorkflow.jpeg).
 */
export default function ComoFuncionaPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-xs font-semibold text-[#00e5ff] hover:underline">
            ← Voltar
          </Link>
          <img src="/brand/app-type.png" alt="Dartfy" className="h-8 w-auto object-contain" />
        </div>

        <div className="glass-card-neon overflow-hidden rounded-3xl p-2">
          <img
            src="/brand/app-workflow.jpg"
            alt="Fluxo de funcionamento do Dartfy"
            className="h-auto w-full rounded-2xl object-contain"
          />
        </div>
      </div>
    </main>
  );
}
