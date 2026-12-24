import {
  BASIS_POINTS,
  EngineValidationError,
  PRICE_BAND,
  type DeliverableBreakdown,
  type EstimateInput,
  type PricingResult,
  type PricingTotals,
  type RoleBreakdown,
} from "./types";
import { assertValidEstimateInput, createRoleMaps } from "./validate";

/** Divisão inteira com arredondamento half-up para numeradores/denominadores não negativos. */
export function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError("Denominador precisa ser positivo.");
  if (numerator < 0n) throw new RangeError("Numerador não pode ser negativo.");
  return (2n * numerator + denominator) / (2n * denominator);
}

function toSafeNumber(value: bigint, label: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new EngineValidationError(`Valor calculado excede o limite seguro para ${label}.`);
  }
  return Number(value);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function adjustedHoursFor(hours: number, contingencyBp: number): number {
  return round2((hours * (BASIS_POINTS + contingencyBp)) / BASIS_POINTS);
}

export function calculatePricing(input: EstimateInput): PricingResult {
  assertValidEstimateInput(input);

  const { config, roles, deliverables, team } = input;
  const { byId, order } = createRoleMaps(roles);
  const peopleByRole = new Map(team.map((member) => [member.roleId, member.people]));

  // Horas por papel e por entregável.
  const hoursByRole = new Map<string, number>();
  for (const roleId of order) hoursByRole.set(roleId, 0);

  const byDeliverable: DeliverableBreakdown[] = deliverables.map((deliverable, index) => {
    let hours = 0;
    let directCostCents = 0;

    for (const [roleId, roleHours] of Object.entries(deliverable.hoursByRole)) {
      const role = byId.get(roleId);
      if (!role) continue; // já validado
      hours += roleHours;
      directCostCents += roleHours * role.costPerHourCents;
      hoursByRole.set(roleId, (hoursByRole.get(roleId) ?? 0) + roleHours);
    }

    return {
      id: deliverable.id ?? `deliverable-${index + 1}`,
      name: deliverable.name,
      hours,
      adjustedHours: adjustedHoursFor(hours, config.contingencyBp),
      directCostCents,
      adjustedCostCents: toSafeNumber(
        roundHalfUpDiv(BigInt(directCostCents) * BigInt(BASIS_POINTS + config.contingencyBp), BigInt(BASIS_POINTS)),
        "custo ajustado do entregável",
      ),
    };
  });

  let directHours = 0;
  let directCostCents = 0;
  const byRole: RoleBreakdown[] = [];

  for (const roleId of order) {
    const role = byId.get(roleId)!;
    const hours = hoursByRole.get(roleId) ?? 0;
    const people = peopleByRole.get(roleId) ?? 0;
    const capacityPerSprint = people * config.hoursPerWeekPerPerson * config.sprintWeeks;
    const adjustedHours = (hours * (BASIS_POINTS + config.contingencyBp)) / BASIS_POINTS;
    const roleDirectCostCents = hours * role.costPerHourCents;
    const adjustedCostCents = toSafeNumber(
      roundHalfUpDiv(BigInt(roleDirectCostCents) * BigInt(BASIS_POINTS + config.contingencyBp), BigInt(BASIS_POINTS)),
      "custo ajustado do papel",
    );

    directHours += hours;
    directCostCents += roleDirectCostCents;

    byRole.push({
      roleId,
      roleName: role.name,
      people,
      hours,
      adjustedHours: round2(adjustedHours),
      costPerHourCents: role.costPerHourCents,
      directCostCents: roleDirectCostCents,
      adjustedCostCents,
      capacityPerSprint: round2(capacityPerSprint),
      sprintsNeeded: hours > 0 ? Math.max(1, Math.ceil(adjustedHours / capacityPerSprint - 1e-9)) : 0,
    });
  }

  // Custo: direto -> contingência -> overhead.
  const contingencyCents = toSafeNumber(
    roundHalfUpDiv(BigInt(directCostCents) * BigInt(config.contingencyBp), BigInt(BASIS_POINTS)),
    "contingência",
  );
  const adjustedDirectCostCents = directCostCents + contingencyCents;
  const overheadCents = toSafeNumber(
    roundHalfUpDiv(BigInt(adjustedDirectCostCents) * BigInt(config.overheadBp), BigInt(BASIS_POINTS)),
    "overhead",
  );
  const totalCostCents = adjustedDirectCostCents + overheadCents;

  // Preço: custo_total / (1 - margem - imposto).
  const divisor = BigInt(BASIS_POINTS - config.marginBp - config.taxBp);
  const priceNumerator = BigInt(totalCostCents) * BigInt(BASIS_POINTS);
  const priceCents = toSafeNumber(roundHalfUpDiv(priceNumerator, divisor), "preço");

  let taxCents = toSafeNumber(roundHalfUpDiv(BigInt(priceCents) * BigInt(config.taxBp), BigInt(BASIS_POINTS)), "imposto");
  let marginCents = toSafeNumber(roundHalfUpDiv(BigInt(priceCents) * BigInt(config.marginBp), BigInt(BASIS_POINTS)), "margem");

  // Resíduo de arredondamento (no máximo alguns centavos) vai para margem ou imposto,
  // garantindo que custo + imposto + margem === preço.
  const residual = priceCents - totalCostCents - marginCents - taxCents;
  if (residual !== 0) {
    if (config.marginBp > 0) marginCents += residual;
    else if (config.taxBp > 0) taxCents += residual;
  }

  const priceLowCents = toSafeNumber(
    roundHalfUpDiv(priceNumerator * BigInt(PRICE_BAND.lowBp), divisor * BigInt(BASIS_POINTS)),
    "preço otimista",
  );
  const priceHighCents = toSafeNumber(
    roundHalfUpDiv(priceNumerator * BigInt(PRICE_BAND.highBp), divisor * BigInt(BASIS_POINTS)),
    "preço pessimista",
  );

  const totals: PricingTotals = {
    directHours,
    adjustedHours: adjustedHoursFor(directHours, config.contingencyBp),
    directCostCents,
    contingencyCents,
    adjustedDirectCostCents,
    overheadCents,
    totalCostCents,
    priceCents,
    priceLowCents,
    priceHighCents,
    marginCents,
    taxCents,
  };

  return { totals, byRole, byDeliverable };
}
