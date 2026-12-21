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
