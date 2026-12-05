import { SITE_URL } from "@/config/site";

/** Remove tudo que não for dígito. */
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Normaliza número brasileiro de WhatsApp para 11 dígitos (DDD + 9 dígitos). */
export function normalizeWhatsApp(input: string): string {
  const digits = onlyDigits(input);
  if (digits.length === 13 && digits.startsWith("55")) {
    return digits.slice(2);
  }
  return digits.slice(0, 11);
}

export function isValidWhatsApp(digits: string): boolean {
  return /^[0-9]{11}$/.test(digits);
}

/** Formata 11 dígitos como (11) 99999-9999. */
export function formatWhatsApp(digits: string): string {
  const d = normalizeWhatsApp(digits);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
}

/** Formata 11 dígitos de CPF como 000.000.000-00. */
export function formatCPF(input: string): string {
  const d = onlyDigits(input).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

/** Formata 14 dígitos de CNPJ como 00.000.000/0000-00. */
export function formatCNPJ(input: string): string {
  const d = onlyDigits(input).slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

/** Formata valor em centavos para R$ 4,99. */
export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/** Formata data YYYY-MM-DD para exibição amigável (ex: Sex, 12 Dez). */
export function formatEventDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  })
    .format(date)
    .replace(/\.$/, "");
}

/** Formata hora HH:MM:SS para HH:MM. */
export function formatEventTime(time: string): string {
  return time.slice(0, 5);
}

/** SmartLinks com parâmetro ÚNICO (evita quebra de link no WhatsApp). */
export function buildSignUpLink(whatsapp11: string, baseUrl = SITE_URL): string {
  return `${baseUrl}/?SignUp=${normalizeWhatsApp(whatsapp11)}`;
}

export function buildInvitationLink(inviteCode8: string, baseUrl = SITE_URL): string {
  return `${baseUrl}/?Invitation=${inviteCode8.trim().toUpperCase()}`;
}

export function buildSignUpInvitationLink(
  whatsapp11: string,
  inviteCode8: string,
  baseUrl = SITE_URL,
): string {
  return `${baseUrl}/?SignUpInvitation=${normalizeWhatsApp(whatsapp11)}${inviteCode8.trim().toUpperCase()}`;
}

export function buildWhatsAppShareUrl(message: string, phone11?: string): string {
  const encoded = encodeURIComponent(message);
  if (phone11 && isValidWhatsApp(phone11)) {
    return `https://wa.me/55${phone11}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

/** E-mail sintético usado no Supabase Auth para autenticar por WhatsApp + Senha. */
export function whatsappToAuthEmail(whatsapp11: string): string {
  return `${normalizeWhatsApp(whatsapp11)}@dartfy.app`;
}
