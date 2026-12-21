import { describe, expect, it } from "vitest";
import {
  calculateEstimate,
  calculatePricing,
  calculateSchedule,
  EngineValidationError,
  roundHalfUpDiv,
  type DeliverableInput,
  type EstimateInput,
  type PricingConfig,
} from "./index";
import { formatBRL } from "@/lib/format";

const config: PricingConfig = {
  overheadBp: 1_500,
  taxBp: 1_000,
  marginBp: 2_000,
  contingencyBp: 1_000,
  sprintWeeks: 2,
  hoursPerWeekPerPerson: 32,
};

const roles = [
  { id: "dev", name: "Dev Pleno", costPerHourCents: 8_000 },
  { id: "designer", name: "Designer", costPerHourCents: 7_000 },
  { id: "qa", name: "QA", costPerHourCents: 6_000 },
];

const deliverables: DeliverableInput[] = [
  { name: "Backend/API", hoursByRole: { dev: 120 } },
  { name: "Frontend Web", hoursByRole: { dev: 80 } },
  { name: "UX/UI", hoursByRole: { designer: 30 } },
  { name: "QA", hoursByRole: { qa: 20 } },
];

const team = [
  { roleId: "dev", people: 2 },
  { roleId: "designer", people: 1 },
  { roleId: "qa", people: 1 },
];

const exampleInput: EstimateInput = { config, roles, deliverables, team };

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
  }
  return value;
}

describe("roundHalfUpDiv", () => {
  it("arredonda metades para cima", () => {
    expect(roundHalfUpDiv(1n, 2n)).toBe(1n);
    expect(roundHalfUpDiv(5n, 2n)).toBe(3n);
    expect(roundHalfUpDiv(1n, 3n)).toBe(0n);
    expect(roundHalfUpDiv(2n, 3n)).toBe(1n);
  });

  it("rejeita denominador inválido e numerador negativo", () => {
    expect(() => roundHalfUpDiv(1n, 0n)).toThrow(RangeError);
    expect(() => roundHalfUpDiv(-1n, 2n)).toThrow(RangeError);
  });
});

describe("motor de precificação — exemplo de referência", () => {
  const result = calculateEstimate(exampleInput);

  it("calcula os totais do exemplo do plano", () => {
    expect(result.totals).toEqual({
      directHours: 250,
      adjustedHours: 275,
      directCostCents: 1_930_000,
      contingencyCents: 193_000,
      adjustedDirectCostCents: 2_123_000,
      overheadCents: 318_450,
      totalCostCents: 2_441_450,
      priceCents: 3_487_786,
      priceLowCents: 2_964_618,
      priceHighCents: 4_534_121,
      marginCents: 697_557,
      taxCents: 348_779,
    });
  });

  it("mantém a composição do preço fechando exatamente", () => {
    const { totalCostCents, taxCents, marginCents, priceCents } = result.totals;
    expect(totalCostCents + taxCents + marginCents).toBe(priceCents);
    expect(result.totals.priceCents).toBeGreaterThan(result.totals.totalCostCents);
    expect(result.totals.priceLowCents).toBeLessThan(result.totals.priceCents);
    expect(result.totals.priceHighCents).toBeGreaterThan(result.totals.priceCents);
  });

  it("formata o preço em BRL", () => {
    expect(formatBRL(result.totals.priceCents).replace(/\u00a0/g, " ")).toBe("R$ 34.877,86");
  });

  it("quebra por papel com horas, custos e capacidade", () => {
    expect(result.byRole).toEqual([
      {
        roleId: "dev",
        roleName: "Dev Pleno",
        people: 2,
        hours: 200,
        adjustedHours: 220,
        costPerHourCents: 8_000,
        directCostCents: 1_600_000,
        adjustedCostCents: 1_760_000,
        capacityPerSprint: 128,
        sprintsNeeded: 2,
      },
      {
        roleId: "designer",
        roleName: "Designer",
        people: 1,
        hours: 30,
        adjustedHours: 33,
        costPerHourCents: 7_000,
        directCostCents: 210_000,
        adjustedCostCents: 231_000,
        capacityPerSprint: 64,
        sprintsNeeded: 1,
      },
      {
        roleId: "qa",
        roleName: "QA",
        people: 1,
        hours: 20,
        adjustedHours: 22,
        costPerHourCents: 6_000,
        directCostCents: 120_000,
        adjustedCostCents: 132_000,
        capacityPerSprint: 64,
        sprintsNeeded: 1,
      },
    ]);
  });

  it("quebra por entregável", () => {
    expect(result.byDeliverable).toEqual([
      {
        id: "deliverable-1",
        name: "Backend/API",
        hours: 120,
        adjustedHours: 132,
        directCostCents: 960_000,
        adjustedCostCents: 1_056_000,
      },
      {
        id: "deliverable-2",
        name: "Frontend Web",
        hours: 80,
        adjustedHours: 88,
        directCostCents: 640_000,
        adjustedCostCents: 704_000,
      },
      {
        id: "deliverable-3",
        name: "UX/UI",
        hours: 30,
        adjustedHours: 33,
        directCostCents: 210_000,
        adjustedCostCents: 231_000,
      },
      {
        id: "deliverable-4",
        name: "QA",
        hours: 20,
        adjustedHours: 22,
        directCostCents: 120_000,
        adjustedCostCents: 132_000,
      },
    ]);
  });

  it("calcula o cronograma em sprints com gargalo por papel", () => {
    expect(result.schedule).toEqual({
      sprints: 2,
      weeks: 4,
      capacityPerSprint: 256,
      capacityByRole: { dev: 128, designer: 64, qa: 64 },
      roleSprints: { dev: 2, designer: 1, qa: 1 },
      bottlenecks: ["dev"],
    });
  });

  it("não muta o input", () => {
    const frozen = deepFreeze(structuredClone(exampleInput));
    expect(() => calculateEstimate(frozen)).not.toThrow();
  });

  it("expõe pricing e schedule separadamente com o mesmo resultado", () => {
    expect(calculatePricing(exampleInput).totals).toEqual(result.totals);
    expect(calculateSchedule(exampleInput)).toEqual(result.schedule);
  });
});

describe("arredondamento e bordas", () => {
  it("não cria sprint extra quando a divisão dá 1 + epsilon", () => {
    const input: EstimateInput = {
      config: { ...config, contingencyBp: 1_000 },
      roles: [{ id: "dev", name: "Dev", costPerHourCents: 8_000 }],
      deliverables: [{ name: "Entrega", hoursByRole: { dev: 100 } }],
      team: [{ roleId: "dev", people: 1.71875 }], // capacidade = 1.71875 * 32 * 2 = 110
    };
    const schedule = calculateSchedule(input);
    expect(schedule.sprints).toBe(1);
    expect(schedule.weeks).toBe(2);
  });

  it("mantém margem zero e composição fechada quando o imposto arredonda", () => {
    for (const costPerHourCents of [101, 333, 777, 1_999, 12_345]) {
      const result = calculatePricing({
        config: { ...config, marginBp: 0, taxBp: 1_000, contingencyBp: 0, overheadBp: 0 },
        roles: [{ id: "dev", name: "Dev", costPerHourCents }],
        deliverables: [{ name: "Entrega", hoursByRole: { dev: 1 } }],
        team: [{ roleId: "dev", people: 1 }],
      });
      expect(result.totals.marginCents).toBe(0);
      expect(result.totals.taxCents).toBeGreaterThanOrEqual(0);
      expect(result.totals.totalCostCents + result.totals.taxCents + result.totals.marginCents).toBe(
        result.totals.priceCents,
      );
    }
  });

  it("fecha a composição em diversas combinações de configuração", () => {
    const configs: PricingConfig[] = [
      config,
      { ...config, overheadBp: 0, contingencyBp: 0, marginBp: 0, taxBp: 0 },
      { ...config, overheadBp: 2_350, contingencyBp: 750, marginBp: 3_333, taxBp: 1_234 },
      { ...config, overheadBp: 10_000, contingencyBp: 10_000, marginBp: 1_000, taxBp: 8_000 },
      { ...config, marginBp: 0, taxBp: 9_500, overheadBp: 777, contingencyBp: 333 },
    ];

    for (const cfg of configs) {
      const result = calculateEstimate({ ...exampleInput, config: cfg });
      const { totalCostCents, taxCents, marginCents, priceCents, directCostCents } = result.totals;
      expect(totalCostCents + taxCents + marginCents).toBe(priceCents);
      expect(priceCents).toBeGreaterThanOrEqual(totalCostCents);
      expect(totalCostCents).toBeGreaterThanOrEqual(directCostCents);
      expect(taxCents).toBeGreaterThanOrEqual(0);
      expect(marginCents).toBeGreaterThanOrEqual(0);
    }
  });

  it("ignora entregáveis sem horas no total e aceita papel extra sem horas", () => {
    const input: EstimateInput = {
      ...exampleInput,
      roles: [...roles, { id: "po", name: "PO", costPerHourCents: 9_000 }],
      deliverables: [...deliverables, { name: "Documentação", hoursByRole: { dev: 0, po: 0 } }],
    };
    const result = calculateEstimate(input);
    expect(result.totals.directHours).toBe(250);
    expect(result.byRole.find((role) => role.roleId === "po")).toMatchObject({
      hours: 0,
      adjustedHours: 0,
      sprintsNeeded: 0,
    });
    expect(result.schedule.roleSprints.po).toBe(0);
  });
});

describe("validações", () => {
  it("rejeita margem + imposto >= 100%", () => {
    const invalid = { ...exampleInput, config: { ...config, marginBp: 6_000, taxBp: 4_000 } };
    expect(() => calculateEstimate(invalid)).toThrowError(EngineValidationError);
    expect(() => calculateEstimate(invalid)).toThrowError(/Margem \+ imposto/);
  });

  it("rejeita papel desconhecido em entregável", () => {
    const invalid: EstimateInput = {
      ...exampleInput,
      deliverables: [{ name: "Backend", hoursByRole: { dev: 100, inexistente: 10 } }],
    };
    expect(() => calculateEstimate(invalid)).toThrowError(/papel desconhecido: inexistente/);
  });

  it("rejeita horas negativas ou fracionadas", () => {
    const negative: EstimateInput = {
      ...exampleInput,
      deliverables: [{ name: "Backend", hoursByRole: { dev: -10 } }],
    };
    expect(() => calculateEstimate(negative)).toThrowError(/horas inválidas/);

    const fractional: EstimateInput = {
      ...exampleInput,
      deliverables: [{ name: "Backend", hoursByRole: { dev: 10.5 } }],
    };
    expect(() => calculateEstimate(fractional)).toThrowError(/horas inválidas/);
  });

  it("rejeita papel com horas sem capacidade no time", () => {
    const invalid: EstimateInput = {
      ...exampleInput,
      team: [
        { roleId: "dev", people: 2 },
        { roleId: "qa", people: 1 },
      ],
    };
    expect(() => calculateEstimate(invalid)).toThrowError(/Time sem capacidade para o papel "Designer"/);
  });

  it("rejeita time com papel duplicado ou desconhecido", () => {
    const duplicate: EstimateInput = {
      ...exampleInput,
      team: [...team, { roleId: "dev", people: 1 }],
    };
    expect(() => calculateEstimate(duplicate)).toThrowError(/Papel duplicado no time: dev/);

    const unknown: EstimateInput = {
      ...exampleInput,
      team: [...team, { roleId: "gerente", people: 1 }],
    };
    expect(() => calculateEstimate(unknown)).toThrowError(/papel desconhecido: gerente/);
  });

  it("rejeita estimativa sem horas", () => {
    const invalid: EstimateInput = {
      ...exampleInput,
      deliverables: [{ name: "Vazio", hoursByRole: { dev: 0 } }],
    };
    expect(() => calculateEstimate(invalid)).toThrowError(/pelo menos uma hora alocada/);
  });

  it("rejeita configurações fora dos limites", () => {
    const cases: Array<Partial<PricingConfig>> = [
      { overheadBp: -1 },
      { overheadBp: 10_001 },
      { contingencyBp: 10_001 },
      { marginBp: -100 },
      { taxBp: -100 },
      { sprintWeeks: 0 },
      { sprintWeeks: 5 },
      { sprintWeeks: 1.5 },
      { hoursPerWeekPerPerson: 0 },
      { hoursPerWeekPerPerson: 61 },
    ];
    for (const patch of cases) {
      const invalid = { ...exampleInput, config: { ...config, ...patch } };
      expect(() => calculateEstimate(invalid)).toThrowError(EngineValidationError);
    }
  });

  it("rejeita custo/hora zero ou fracionado", () => {
    const invalid: EstimateInput = {
      ...exampleInput,
      roles: [{ id: "dev", name: "Dev", costPerHourCents: 0 }],
    };
    expect(() => calculateEstimate(invalid)).toThrowError(/custo\/hora maior que zero/);
  });

  it("agrega múltiplas pendências em uma única exceção", () => {
    try {
      calculatePricing({
        ...exampleInput,
        config: { ...config, sprintWeeks: 9, marginBp: 8_000, taxBp: 3_000 },
        deliverables: [{ name: "", hoursByRole: { fantasma: 10 } }],
      });
      expect.unreachable("deveria ter lançado erro");
    } catch (error) {
      expect(error).toBeInstanceOf(EngineValidationError);
      const issues = (error as EngineValidationError).issues;
      expect(issues.length).toBeGreaterThanOrEqual(3);
    }
  });
});
