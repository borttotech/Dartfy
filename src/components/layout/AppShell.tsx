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
    ...(profile.status === "Embaixador"
      ? [{ href: "/embaixador", label: "Embaixador", icon: "🌟" }]
      : []),
    { href: "/perfil", label: "Perfil", icon: "👤" },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col pb-24">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070611]/80 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/brand/app-type.png"
              alt="Dartfy"
              className="h-8 w-auto object-contain"
            />
          </Link>

          <div className="flex items-center gap-2">
            {profile.status !== "Normal" && (
              <span className="rounded-full border border-[#00e5ff]/40 bg-[#00e5ff]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#00e5ff]">
                {profile.status}
              </span>
            )}
            <Link
              href="/perfil"
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-1.5 pr-3 text-xs font-medium text-white/90 hover:border-[#ff2d95]/50"
            >
              {profile.foto_url ? (
                <img
                  src={profile.foto_url}
                  alt={profile.nome}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#ff2d95] to-[#9d4edd] text-[11px] font-bold text-white">
                  {profile.nome.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[100px] truncate">{profile.nome.split(" ")[0]}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pt-5">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#070611]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center justify-around px-2 py-2">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? "bg-[#ff2d95]/20 text-[#ff2d95]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                <span className="text-base leading-none">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
