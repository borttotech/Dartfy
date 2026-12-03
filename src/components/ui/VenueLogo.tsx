import type { EstabelecimentoTipo } from "@/lib/types";

interface VenueLogoProps {
  nome: string;
  logoUrl?: string | null;
  tipo?: EstabelecimentoTipo | string;
  size?: "sm" | "md" | "lg";
}

function getInitials(nome: string): string {
  const words = nome
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["de", "da", "do", "dos", "das", "&"].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return nome.slice(0, 2).toUpperCase();
}

function getGradientByTipo(tipo?: string): string {
  switch (tipo) {
    case "Restaurante":
      return "from-[#ffb703] via-[#fb5607] to-[#ff006e]";
    case "Balada":
      return "from-[#9d4edd] via-[#ff2d95] to-[#00e5ff]";
    case "Cafeteria":
      return "from-[#00e5ff] via-[#00b4d8] to-[#7209b7]";
    default:
      return "from-[#ff2d95] via-[#c81d77] to-[#7209b7]";
  }
}

export function VenueLogo({ nome, logoUrl, tipo, size = "md" }: VenueLogoProps) {
  const sizeClass =
    size === "sm"
      ? "h-10 w-10 text-sm rounded-xl"
      : size === "lg"
        ? "h-16 w-16 text-xl rounded-2xl"
        : "h-12 w-12 text-base rounded-2xl";

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${nome}`}
        className={`${sizeClass} shrink-0 border border-white/20 bg-black/40 object-cover`}
      />
    );
  }

  return (
    <span
      aria-label={`Logo ${nome}`}
      className={`${sizeClass} flex shrink-0 items-center justify-center bg-gradient-to-br ${getGradientByTipo(tipo)} font-display font-extrabold tracking-tight text-white shadow-[0_0_18px_rgba(255,45,149,0.28)] ring-1 ring-white/25`}
    >
      {getInitials(nome)}
    </span>
  );
}

/**
 * Fallback de imagens reais de Imagens/Partner Samples para cortesias iniciais
 * quando foto_url ainda não estiver preenchida no banco.
 */
export function getFallbackPerkPhoto(estabelecimentoNome: string, tipo?: string): string {
  const byName: Record<string, string> = {
    "Neon Pulse Rooftop": "/samples/double-caipirinha-chopp.jpg",
    "Velvet Lounge & Drinks": "/samples/caipirinha-morango.jpg",
    "Brava Gastronomia": "/samples/italian-food.jpg",
    "Midnight Club 303": "/samples/caipirinha-tropical.jpg",
    "Aurora Café & Bistrô": "/samples/capuccino.jpg",
    "Boteco do Mirante": "/samples/chopp.jpg",
  };
  if (byName[estabelecimentoNome]) return byName[estabelecimentoNome];

  switch (tipo) {
    case "Restaurante":
      return "/samples/italian-food.jpg";
    case "Balada":
      return "/samples/caipirinha-tropical.jpg";
    case "Cafeteria":
      return "/samples/capuccino.jpg";
    default:
      return "/samples/double-caipirinha-chopp.jpg";
  }
}
