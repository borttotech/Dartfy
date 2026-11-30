import { PRICING } from "@/config/site";
import { formatBRL } from "./format";

export interface EventPriceBreakdown {
  totalPessoas: number;
  pessoasIncluidas: number;
  pessoasExtras: number;
  valorCentavos: number;
  valorFormatado: string;
}

/**
 * Regra oficial do MVP:
 * R$ 4,99 (até 5 pessoas) + R$ 0,99 por pessoa adicional.
 */
export function calcularValorEvento(totalPessoas: number): EventPriceBreakdown {
  const safeTotal = Math.max(1, Math.floor(totalPessoas));
  const pessoasExtras = Math.max(0, safeTotal - PRICING.includedPeople);
  const valorCentavos = PRICING.baseCents + pessoasExtras * PRICING.extraPersonCents;

  return {
    totalPessoas: safeTotal,
    pessoasIncluidas: Math.min(safeTotal, PRICING.includedPeople),
    pessoasExtras,
    valorCentavos,
    valorFormatado: formatBRL(valorCentavos),
  };
}
