import { EngineValidationError } from "./types";
import type { DeliverableInput, EstimateInput, PricingConfig, Role, TeamMember } from "./types";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateConfig(config: PricingConfig): string[] {
  const issues: string[] = [];

  if (!isFiniteNumber(config.overheadBp) || !Number.isInteger(config.overheadBp) || config.overheadBp < 0 || config.overheadBp > 10_000) {
    issues.push("Overhead deve estar entre 0% e 100%.");
  }
  if (!isFiniteNumber(config.taxBp) || !Number.isInteger(config.taxBp) || config.taxBp < 0) {
    issues.push("Imposto não pode ser negativo.");
  }
  if (!isFiniteNumber(config.marginBp) || !Number.isInteger(config.marginBp) || config.marginBp < 0) {
    issues.push("Margem não pode ser negativa.");
  }
  if (isFiniteNumber(config.marginBp) && isFiniteNumber(config.taxBp) && config.marginBp + config.taxBp >= 10_000) {
    issues.push("Margem + imposto deve ser menor que 100%.");
  }
  if (
    !isFiniteNumber(config.contingencyBp) ||
    !Number.isInteger(config.contingencyBp) ||
    config.contingencyBp < 0 ||
    config.contingencyBp > 10_000
  ) {
    issues.push("Contingência deve estar entre 0% e 100%.");
  }
  if (!isFiniteNumber(config.sprintWeeks) || !Number.isInteger(config.sprintWeeks) || config.sprintWeeks < 1 || config.sprintWeeks > 4) {
    issues.push("Duração da sprint deve ser um número inteiro de 1 a 4 semanas.");
  }
  if (
    !isFiniteNumber(config.hoursPerWeekPerPerson) ||
    config.hoursPerWeekPerPerson <= 0 ||
    config.hoursPerWeekPerPerson > 60
  ) {
    issues.push("Horas semanais por pessoa deve estar entre 0 (exclusivo) e 60.");
  }

  return issues;
}

export function validateRoles(roles: Role[]): string[] {
  const issues: string[] = [];

  if (!Array.isArray(roles) || roles.length === 0) {
    issues.push("A organização precisa de pelo menos um papel cadastrado.");
    return issues;
  }

  const seen = new Set<string>();
  for (const role of roles) {
    if (!role.id || !role.id.trim()) {
      issues.push("Todo papel precisa de um id.");
      continue;
    }
    if (seen.has(role.id)) {
      issues.push(`Papel duplicado: ${role.id}.`);
    }
    seen.add(role.id);
    if (!role.name || !role.name.trim()) {
      issues.push(`Papel ${role.id} sem nome.`);
    }
    if (
      !isFiniteNumber(role.costPerHourCents) ||
      !Number.isInteger(role.costPerHourCents) ||
      role.costPerHourCents <= 0
    ) {
      issues.push(`Papel ${role.name || role.id} precisa de custo/hora maior que zero (em centavos).`);
    }
  }

  return issues;
}

export function validateDeliverables(deliverables: DeliverableInput[], roleIds: Set<string>): string[] {
  const issues: string[] = [];

  if (!Array.isArray(deliverables) || deliverables.length === 0) {
    issues.push("A estimativa precisa de pelo menos um entregável.");
    return issues;
  }

  let totalHours = 0;
  deliverables.forEach((deliverable, index) => {
    const label = deliverable.name?.trim() || `Entregável #${index + 1}`;
    if (!deliverable.name || !deliverable.name.trim()) {
      issues.push(`Entregável #${index + 1} sem nome.`);
    }
    if (!deliverable.hoursByRole || typeof deliverable.hoursByRole !== "object") {
      issues.push(`Entregável "${label}" sem horas por papel.`);
      return;
    }
    for (const [roleId, hours] of Object.entries(deliverable.hoursByRole)) {
      if (!roleIds.has(roleId)) {
        issues.push(`Entregável "${label}" referencia papel desconhecido: ${roleId}.`);
        continue;
      }
      if (!isFiniteNumber(hours) || !Number.isInteger(hours) || hours < 0) {
        issues.push(`Entregável "${label}" tem horas inválidas para o papel ${roleId} (use inteiros >= 0).`);
        continue;
      }
      totalHours += hours;
    }
  });

  if (issues.length === 0 && totalHours <= 0) {
    issues.push("A estimativa precisa de pelo menos uma hora alocada.");
  }

  return issues;
}

export function validateTeam(team: TeamMember[], roleIds: Set<string>): string[] {
  const issues: string[] = [];

  if (!Array.isArray(team)) {
    issues.push("Time inválido.");
    return issues;
  }

  const seen = new Set<string>();
  for (const member of team) {
    if (!roleIds.has(member.roleId)) {
      issues.push(`Time referencia papel desconhecido: ${member.roleId}.`);
      continue;
    }
    if (seen.has(member.roleId)) {
      issues.push(`Papel duplicado no time: ${member.roleId}.`);
    }
    seen.add(member.roleId);
    if (!isFiniteNumber(member.people) || member.people < 0) {
      issues.push(`Quantidade de pessoas inválida para o papel ${member.roleId}.`);
    }
  }

  return issues;
}

/**
 * Valida o input completo e lança EngineValidationError com todas as pendências.
 * Regra extra: todo papel com horas alocadas precisa de capacidade > 0 no time.
 */
export function assertValidEstimateInput(input: EstimateInput): void {
  const issues: string[] = [];

  if (!input || typeof input !== "object") {
    throw new EngineValidationError("Input de estimativa inválido.");
  }

  issues.push(...validateConfig(input.config));
  issues.push(...validateRoles(input.roles));

  const roleIds = new Set(input.roles.map((role) => role.id));
  issues.push(...validateDeliverables(input.deliverables, roleIds));
  issues.push(...validateTeam(input.team, roleIds));

  if (issues.length > 0) {
    throw new EngineValidationError(issues);
  }

  // Capacidade por papel: papel com horas precisa de gente alocada.
  const peopleByRole = new Map(input.team.map((member) => [member.roleId, member.people]));
  const hoursByRole = new Map<string, number>();
  for (const deliverable of input.deliverables) {
    for (const [roleId, hours] of Object.entries(deliverable.hoursByRole)) {
      hoursByRole.set(roleId, (hoursByRole.get(roleId) ?? 0) + hours);
    }
  }

  for (const role of input.roles) {
    const hours = hoursByRole.get(role.id) ?? 0;
    if (hours <= 0) continue;
    const people = peopleByRole.get(role.id) ?? 0;
    const capacity = people * input.config.hoursPerWeekPerPerson * input.config.sprintWeeks;
    if (capacity <= 0) {
      issues.push(`Time sem capacidade para o papel "${role.name}": aloque ao menos uma pessoa ou retire as horas desse papel.`);
    }
  }

  if (issues.length > 0) {
    throw new EngineValidationError(issues);
  }
}

export function createRoleMaps(roles: Role[]) {
  return {
    byId: new Map(roles.map((role) => [role.id, role])),
    order: roles.map((role) => role.id),
  };
}
