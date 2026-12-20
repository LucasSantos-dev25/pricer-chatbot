import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Converte texto digitado em reais (ex.: "1.234,56" ou "1234.56") para centavos. */
export function parseBRLToCents(value: string): number | null {
  const cleaned = value.replace(/[^\d,.-]/g, "").trim();
  if (!cleaned) return null;
  let normalized: string;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = cleaned;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function formatCentsInput(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Converte percentual digitado (ex.: "15,5") para basis points (1550). */
export function parsePercentToBp(value: string): number | null {
  const parsed = parseBRLToCents(value);
  if (parsed === null) return null;
  // 15,5% -> 15,5 * 100 = 1550 bp. parseBRLToCents("15,5") = 1550 centavos = 1550 bp.
  return parsed;
}

export function formatBpInput(bp: number): string {
  return (bp / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1);
  if (words.length === 0) return name.slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}
