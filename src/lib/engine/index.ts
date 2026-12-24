import { calculatePricing } from "./pricing";
import { calculateSchedule } from "./schedule";
import type { EstimateInput, EstimateResult } from "./types";

/**
 * Ponto de entrada principal do motor: preço + cronograma.
 * Função pura e determinística — sem I/O, sem LLM.
 */
export function calculateEstimate(input: EstimateInput): EstimateResult {
  const pricing = calculatePricing(input);
  const schedule = calculateSchedule(input);
  return { ...pricing, schedule };
}

export { calculatePricing, roundHalfUpDiv } from "./pricing";
export { calculateSchedule } from "./schedule";
export * from "./types";
