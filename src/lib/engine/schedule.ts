import { BASIS_POINTS, type EstimateInput, type ScheduleResult } from "./types";
import { assertValidEstimateInput, createRoleMaps } from "./validate";

const EPSILON = 1e-9;

function ceilWithTolerance(value: number): number {
  return Math.ceil(value - EPSILON);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Cronograma em sprints.
 * - Capacidade por papel/sprint = pessoas × horas/semana × semanas/sprint.
 * - Sprints = maior entre: demanda total / capacidade total e cada papel individualmente.
 * - O gargalo (bottleneck) é o papel que sozinho exige o número final de sprints.
 */
export function calculateSchedule(input: EstimateInput): ScheduleResult {
  assertValidEstimateInput(input);

  const { config, roles, deliverables, team } = input;
  const { order } = createRoleMaps(roles);
  const peopleByRole = new Map(team.map((member) => [member.roleId, member.people]));

  const hoursByRole = new Map<string, number>();
  for (const roleId of order) hoursByRole.set(roleId, 0);
  for (const deliverable of deliverables) {
    for (const [roleId, hours] of Object.entries(deliverable.hoursByRole)) {
      hoursByRole.set(roleId, (hoursByRole.get(roleId) ?? 0) + hours);
    }
  }

  const contingencyFactor = (BASIS_POINTS + config.contingencyBp) / BASIS_POINTS;
  const capacityByRole: Record<string, number> = {};
  const roleSprints: Record<string, number> = {};
  let totalCapacityPerSprint = 0;
  let totalAdjustedHours = 0;
  let maxRoleSprints = 0;

  for (const role of roles) {
    const people = peopleByRole.get(role.id) ?? 0;
    const capacity = people * config.hoursPerWeekPerPerson * config.sprintWeeks;
    capacityByRole[role.id] = round2(capacity);
    totalCapacityPerSprint += capacity;

    const hours = hoursByRole.get(role.id) ?? 0;
    const adjustedHours = hours * contingencyFactor;
    totalAdjustedHours += adjustedHours;

    if (hours > 0) {
      const needed = ceilWithTolerance(adjustedHours / capacity);
      roleSprints[role.id] = needed;
      if (needed > maxRoleSprints) maxRoleSprints = needed;
    } else {
      roleSprints[role.id] = 0;
    }
  }

  const aggregateSprints = ceilWithTolerance(totalAdjustedHours / totalCapacityPerSprint);
  const sprints = Math.max(1, aggregateSprints, maxRoleSprints);

  const bottlenecks = roles
    .filter((role) => (hoursByRole.get(role.id) ?? 0) > 0 && roleSprints[role.id] === sprints)
    .map((role) => role.id);

  return {
    sprints,
    weeks: sprints * config.sprintWeeks,
    capacityPerSprint: round2(totalCapacityPerSprint),
    capacityByRole,
    roleSprints,
    bottlenecks,
  };
}
