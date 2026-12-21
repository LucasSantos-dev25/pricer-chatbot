export const BASIS_POINTS = 10_000;

/** Faixa de preço: otimista (0,85x) e pessimista (1,30x) sobre o preço recomendado. */
export const PRICE_BAND = {
  lowBp: 8_500,
  highBp: 13_000,
} as const;

export type Complexity = "low" | "medium" | "high";

export interface PricingConfig {
  /** Overhead sobre o custo direto ajustado (basis points; 1500 = 15%). */
  overheadBp: number;
  /** Imposto sobre o preço de venda (basis points; 1000 = 10%). */
  taxBp: number;
  /** Margem líquida desejada sobre o preço (basis points; 2000 = 20%). */
  marginBp: number;
  /** Contingência aplicada às horas/custos diretos (basis points; 1000 = 10%). */
  contingencyBp: number;
  /** Duração da sprint em semanas (1 a 4). */
  sprintWeeks: number;
  /** Horas faturáveis por pessoa por semana. */
  hoursPerWeekPerPerson: number;
}

export interface Role {
  id: string;
  name: string;
  /** Custo interno por hora, em centavos. */
  costPerHourCents: number;
}

export interface DeliverableInput {
  id?: string;
  name: string;
  description?: string;
  complexity?: Complexity;
  /** Horas inteiras por papel. Papéis omitidos valem 0. */
  hoursByRole: Record<string, number>;
}

export interface TeamMember {
  roleId: string;
  /** Quantidade de pessoas no papel; aceita fração (ex.: 0.5). */
  people: number;
}

export interface EstimateInput {
  config: PricingConfig;
  roles: Role[];
  deliverables: DeliverableInput[];
  team: TeamMember[];
}

export interface RoleBreakdown {
  roleId: string;
  roleName: string;
  people: number;
  hours: number;
  adjustedHours: number;
  costPerHourCents: number;
  directCostCents: number;
  adjustedCostCents: number;
  capacityPerSprint: number;
  sprintsNeeded: number;
}

export interface DeliverableBreakdown {
  id?: string;
  name: string;
  hours: number;
  adjustedHours: number;
  directCostCents: number;
  adjustedCostCents: number;
}

export interface PricingTotals {
  directHours: number;
  adjustedHours: number;
  directCostCents: number;
  contingencyCents: number;
  adjustedDirectCostCents: number;
  overheadCents: number;
  totalCostCents: number;
  priceCents: number;
  priceLowCents: number;
  priceHighCents: number;
  marginCents: number;
  taxCents: number;
}

export interface PricingResult {
  totals: PricingTotals;
  byRole: RoleBreakdown[];
  byDeliverable: DeliverableBreakdown[];
}

export interface ScheduleResult {
  sprints: number;
  weeks: number;
  capacityPerSprint: number;
  capacityByRole: Record<string, number>;
  roleSprints: Record<string, number>;
  /** Papéis que sozinhos exigem o número final de sprints. */
  bottlenecks: string[];
}

export interface EstimateResult extends PricingResult {
  schedule: ScheduleResult;
}

export class EngineValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string | string[]) {
    const list = Array.isArray(issues) ? issues : [issues];
    super(list.join(" "));
    this.name = "EngineValidationError";
    this.issues = list;
  }
}
