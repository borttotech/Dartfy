"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserProfile } from "@/lib/types";

interface AppShellProps {
  profile: UserProfile;
  children: React.ReactNode;
}

export function AppShell({ profile, children }: AppShellProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Início", icon: "🏠" },
    { href: "/criar", label: "Criar Meet", icon: "✨" },
    ...(profile.status === "Estabelecimento"
      ? [{ href: "/estabelecimento", label: "Painel Bar", icon: "📷" }]
      : []),
    { href: "/perfil", label: "Perfil", icon: "👤" },
  ];

  return (
    <div className="flex min-h-dvh w-full flex-col pb-24">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070611]/82 px-3 py-2.5 backdrop-blur-xl min-[360px]:px-4 min-[360px]:py-3">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <img
              src="/brand/app-type.png"
              alt="Dartfy"
              className="h-7 w-auto object-contain min-[360px]:h-8"
            />
          </Link>

          <div className="flex min-w-0 items-center gap-1.5 min-[360px]:gap-2">
            {profile.status !== "Normal" && (
              <span className="hidden rounded-full border border-[#00e5ff]/40 bg-[#00e5ff]/15 px-2 py-0.5 text-[10px] font-semibold text-[#00e5ff] min-[360px]:inline-block">
                {profile.status}
              </span>
            )}
            <Link
              href="/perfil"
              className="flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-2.5 text-xs font-medium text-white/90 hover:border-[#ff2d95]/50 min-[360px]:gap-2 min-[360px]:pl-1.5 min-[360px]:pr-3"
            >
              {profile.foto_url ? (
                <img
                  src={profile.foto_url}
                  alt={profile.nome}
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff2d95] to-[#9d4edd] text-[11px] font-bold text-white">
                  {profile.nome.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[78px] truncate min-[360px]:max-w-[100px]">
                {profile.nome.split(" ")[0]}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-3 pt-4 min-[360px]:px-4 min-[360px]:pt-5">{children}</main>

      <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[var(--stage-max-w)] -translate-x-1/2 border-t border-white/15 bg-[#070611]/35 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_rgba(255,45,149,0.14)] backdrop-blur-md">
        <div className="flex items-center justify-around px-1.5 py-2 min-[360px]:px-2">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 text-[10px] font-semibold transition min-[360px]:px-4 min-[360px]:text-[11px] ${
                  active
                    ? "bg-[#ff2d95]/28 text-white shadow-[0_0_18px_rgba(255,45,149,0.38)] ring-1 ring-[#ff2d95]/60"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="text-base leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                  {item.icon}
                </span>
                <span className="whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
