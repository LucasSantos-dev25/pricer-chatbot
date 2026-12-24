const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

export function formatBRL(cents: number): string {
  return brlFormatter.format(cents / 100);
}

export function formatHours(hours: number): string {
  return `${numberFormatter.format(hours)} h`;
}

export function formatPercentFromBp(bp: number): string {
  return `${numberFormatter.format(bp / 100)}%`;
}

export function formatDate(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(value);
}
