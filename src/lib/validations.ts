import { z } from "zod";

// ---------------------------------------------------------------------------
// Domínio: configuração de precificação e onboarding da organização
// ---------------------------------------------------------------------------

export const pricingConfigSchema = z
  .object({
    overheadBp: z.number().int().min(0).max(10_000),
    taxBp: z.number().int().min(0),
    marginBp: z.number().int().min(0),
    contingencyBp: z.number().int().min(0).max(10_000),
    sprintWeeks: z.number().int().min(1).max(4),
    hoursPerWeekPerPerson: z.number().min(1).max(60),
  })
  .superRefine((config, ctx) => {
    if (config.marginBp + config.taxBp >= 10_000) {
      ctx.addIssue({
        code: "custom",
        path: ["marginBp"],
        message: "Margem + imposto deve ser menor que 100%.",
      });
    }
  });

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(80),
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor hexadecimal no formato #RRGGBB."),
  config: pricingConfigSchema,
  roles: z
    .array(
      z.object({
        /** Chave do papel padrão (ex.: "dev-pleno") para mapear o catálogo de entregáveis. */
        templateKey: z.string().max(40).optional(),
        name: z.string().trim().min(1).max(60),
        costPerHourCents: z.number().int().positive(),
        defaultPeople: z.number().min(0).max(50).optional(),
      }),
    )
    .min(1)
    .max(12),
  includeSampleKnowledge: z.boolean().optional(),
});

export type PricingConfigInput = z.infer<typeof pricingConfigSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

// ---------------------------------------------------------------------------
// Saídas estruturadas do LLM (validadas com Zod + pós-processadas no servidor)
// ---------------------------------------------------------------------------

export const complexitySchema = z.enum(["low", "medium", "high"]);

export const clarifyQuestionSchema = z.object({
  id: z.string().min(1).max(40),
  question: z.string().min(8).max(300),
  why: z.string().max(300),
  defaultAnswer: z.string().max(500),
});

export const clarifyOutputSchema = z.object({
  questions: z.array(clarifyQuestionSchema).max(4),
});

export const decomposeDeliverableSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().min(5).max(800),
  complexity: complexitySchema,
  hoursByRole: z
    .array(
      z.object({
        roleId: z.string().min(1),
        hours: z.number().int().min(0).max(2_000),
      }),
    )
    .min(1)
    .max(8),
});

export const decomposeRiskSchema = z.object({
  description: z.string().min(5).max(400),
  impact: complexitySchema,
  mitigation: z.string().max(400),
});

export const decomposeOutputSchema = z.object({
  title: z.string().min(3).max(120),
  /** String vazia quando o briefing não menciona o cliente. */
  clientName: z.string().max(120),
  summary: z
    .string()
    .min(20)
    .max(1_200)
    .refine((text) => !/(?:R\$|US\$|€)\s*\d/i.test(text), {
      message: "O resumo não pode conter valores monetários; o preço é calculado pelo motor.",
    }),
  deliverables: z.array(decomposeDeliverableSchema).min(3).max(12),
  assumptions: z.array(z.string().min(3).max(300)).min(1).max(12),
  exclusions: z.array(z.string().min(3).max(300)).min(1).max(12),
  risks: z.array(decomposeRiskSchema).min(1).max(10),
  /** Ids das fontes fornecidas no prompt (ex.: "F1", "F2"). */
  citations: z.array(z.string().min(1).max(20)).max(8),
});

export type ClarifyOutput = z.infer<typeof clarifyOutputSchema>;
export type DecomposeOutput = z.infer<typeof decomposeOutputSchema>;
export type DecomposeRisk = z.infer<typeof decomposeRiskSchema>;
