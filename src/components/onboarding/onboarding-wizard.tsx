"use client";

import { ArrowLeft, ArrowRight, Check, Loader2, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_PRICING_CONFIG, DEFAULT_ROLE_SEEDS } from "@/lib/seed/aurora";
import { cn, formatBpInput, formatCentsInput, parseBRLToCents, parsePercentToBp } from "@/lib/utils";

const STEPS = ["Empresa", "Rate card", "Capacidade e time"];

interface RoleDraft {
  templateKey: string;
  name: string;
  costInput: string;
  peopleInput: string;
}

export function OnboardingWizard({ userName }: { userName: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Passo 1
  const [companyName, setCompanyName] = useState("");
  const [brandColor, setBrandColor] = useState("#4F46E5");

  // Passo 2
  const [overheadInput, setOverheadInput] = useState(formatBpInput(DEFAULT_PRICING_CONFIG.overheadBp));
  const [taxInput, setTaxInput] = useState(formatBpInput(DEFAULT_PRICING_CONFIG.taxBp));
  const [marginInput, setMarginInput] = useState(formatBpInput(DEFAULT_PRICING_CONFIG.marginBp));
  const [contingencyInput, setContingencyInput] = useState(formatBpInput(DEFAULT_PRICING_CONFIG.contingencyBp));
  const [roles, setRoles] = useState<RoleDraft[]>(() =>
    DEFAULT_ROLE_SEEDS.map((role) => ({
      templateKey: role.key,
      name: role.name,
      costInput: formatCentsInput(role.costPerHourCents),
      peopleInput: String(role.defaultPeople),
    })),
  );

  // Passo 3
  const [sprintWeeks, setSprintWeeks] = useState(String(DEFAULT_PRICING_CONFIG.sprintWeeks));
  const [hoursPerWeek, setHoursPerWeek] = useState(String(DEFAULT_PRICING_CONFIG.hoursPerWeekPerPerson));
  const [includeSampleKnowledge, setIncludeSampleKnowledge] = useState(true);

  function updateRole(index: number, patch: Partial<RoleDraft>) {
    setRoles((current) => current.map((role, i) => (i === index ? { ...role, ...patch } : role)));
  }

  function resetRateCardExample() {
    setOverheadInput(formatBpInput(DEFAULT_PRICING_CONFIG.overheadBp));
    setTaxInput(formatBpInput(DEFAULT_PRICING_CONFIG.taxBp));
    setMarginInput(formatBpInput(DEFAULT_PRICING_CONFIG.marginBp));
    setContingencyInput(formatBpInput(DEFAULT_PRICING_CONFIG.contingencyBp));
    setRoles(
      DEFAULT_ROLE_SEEDS.map((role) => ({
        templateKey: role.key,
        name: role.name,
        costInput: formatCentsInput(role.costPerHourCents),
        peopleInput: String(role.defaultPeople),
      })),
    );
  }

  function validateStep(current: number): string | null {
    if (current === 0) {
      if (companyName.trim().length < 2) return "Informe o nome da sua empresa (mínimo 2 caracteres).";
      if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) return "Escolha uma cor de marca válida (#RRGGBB).";
      return null;
    }
    if (current === 1) {
      for (const [label, value] of [
        ["overhead", overheadInput],
        ["imposto", taxInput],
        ["margem", marginInput],
        ["contingência", contingencyInput],
      ] as const) {
        const bp = parsePercentToBp(value);
        if (bp === null) return `Informe um percentual válido para ${label}.`;
      }
      const margin = parsePercentToBp(marginInput) ?? 0;
      const tax = parsePercentToBp(taxInput) ?? 0;
      if (margin + tax >= 10_000) return "Margem + imposto deve ser menor que 100%.";
      for (const role of roles) {
        if (role.name.trim().length === 0) return "Todo papel precisa de um nome.";
        const cents = parseBRLToCents(role.costInput);
        if (cents === null || cents <= 0) return `Informe um custo/hora maior que zero para "${role.name}".`;
      }
      return null;
    }
    const sprint = Number(sprintWeeks);
    if (!Number.isInteger(sprint) || sprint < 1 || sprint > 4) return "A sprint deve ter de 1 a 4 semanas.";
    const hours = Number(hoursPerWeek);
    if (!Number.isFinite(hours) || hours < 1 || hours > 60) return "Horas semanais por pessoa deve estar entre 1 e 60.";
    for (const role of roles) {
      const people = Number(role.peopleInput);
      if (!Number.isFinite(people) || people < 0 || people > 50) return `Pessoas inválidas para "${role.name}".`;
    }
    return null;
  }

  function goNext() {
    const issue = validateStep(step);
    if (issue) {
      setError(issue);
      return;
    }
    setError(null);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = validateStep(2) ?? validateStep(1) ?? validateStep(0);
    if (issue) {
      setError(issue);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyName.trim(),
          brandColor,
          config: {
            overheadBp: parsePercentToBp(overheadInput),
            taxBp: parsePercentToBp(taxInput),
            marginBp: parsePercentToBp(marginInput),
            contingencyBp: parsePercentToBp(contingencyInput),
            sprintWeeks: Number(sprintWeeks),
            hoursPerWeekPerPerson: Number(hoursPerWeek),
          },
          roles: roles.map((role) => ({
            templateKey: role.templateKey,
            name: role.name.trim(),
            costPerHourCents: parseBRLToCents(role.costInput),
            defaultPeople: Number(role.peopleInput),
          })),
          includeSampleKnowledge,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      if (!response.ok) {
        throw new Error(data.message ?? "Não foi possível concluir o onboarding.");
      }
      toast("Empresa configurada! Crie sua primeira estimativa.", "success");
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro inesperado. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <p className="text-sm text-slate-500">Olá, {userName.split(" ")[0]}! Vamos configurar sua software house.</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Configuração inicial</h1>
      </div>

      <ol className="mb-6 flex items-center gap-2 text-sm">
        {STEPS.map((label, index) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                index < step
                  ? "bg-emerald-600 text-white"
                  : index === step
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-600",
              )}
            >
              {index < step ? <Check className="size-4" /> : index + 1}
            </span>
            <span className={cn("hidden text-sm sm:block", index === step ? "font-semibold text-slate-900" : "text-slate-500")}>
              {label}
            </span>
            {index < STEPS.length - 1 ? <span className="h-px flex-1 bg-slate-200" /> : null}
          </li>
        ))}
      </ol>

      <form onSubmit={handleSubmit}>
        <Card>
          {step === 0 ? (
            <>
              <CardHeader>
                <CardTitle>Dados da empresa</CardTitle>
                <CardDescription>
                  A cor da marca e o nome aparecem no painel e no PDF das estimativas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="companyName">Nome da empresa</Label>
                  <Input
                    id="companyName"
                    placeholder="Ex.: Estúdio Horizonte Software"
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                    maxLength={80}
                    autoFocus
                  />
                </div>
                <div>
                  <Label htmlFor="brandColor">Cor da marca</Label>
                  <div className="flex items-center gap-3">
                    <input
                      id="brandColor"
                      type="color"
                      value={brandColor}
                      onChange={(event) => setBrandColor(event.target.value.toUpperCase())}
                      className="h-10 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                    />
                    <Input
                      aria-label="Cor hexadecimal"
                      value={brandColor}
                      onChange={(event) => setBrandColor(event.target.value.toUpperCase())}
                      className="w-36 font-mono"
                      maxLength={7}
                    />
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold text-white"
                      style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : "#4F46E5" }}
                    >
                      {companyName.trim().slice(0, 1).toUpperCase() || "E"}
                    </span>
                  </div>
                  <FieldHint>Usada no monograma e na faixa superior do PDF. Upload de logo fica para o pós-MVP.</FieldHint>
                </div>
                <div>
                  <Label htmlFor="currency">Moeda</Label>
                  <Input id="currency" value="Real brasileiro (BRL)" disabled />
                  <FieldHint>No MVP todos os valores são em reais (BRL) e armazenados em centavos.</FieldHint>
                </div>
              </CardContent>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <CardHeader>
                <CardTitle>Rate card e configuração de preço</CardTitle>
                <CardDescription>
                  Custo interno por hora de cada papel e os percentuais que o motor usa para transformar custo em preço.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <Label htmlFor="overhead">Overhead (%)</Label>
                    <Input id="overhead" inputMode="decimal" value={overheadInput} onChange={(e) => setOverheadInput(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="tax">Impostos (%)</Label>
                    <Input id="tax" inputMode="decimal" value={taxInput} onChange={(e) => setTaxInput(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="margin">Margem líquida (%)</Label>
                    <Input id="margin" inputMode="decimal" value={marginInput} onChange={(e) => setMarginInput(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="contingency">Contingência (%)</Label>
                    <Input
                      id="contingency"
                      inputMode="decimal"
                      value={contingencyInput}
                      onChange={(e) => setContingencyInput(e.target.value)}
                    />
                  </div>
                </div>
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
                  Fórmula: <strong>preço = custo total ÷ (1 − margem − impostos)</strong>, onde custo total = custo direto ×
                  (1 + contingência) × (1 + overhead). Margem e imposto incidem sobre o preço de venda.
                </p>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">Papéis (custo interno por hora)</h3>
                    <Button variant="ghost" size="sm" onClick={resetRateCardExample}>
                      <RotateCcw /> Usar exemplo
                    </Button>
                  </div>
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2 font-medium">Papel</th>
                          <th className="px-3 py-2 font-medium">Custo/hora (R$)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {roles.map((role, index) => (
                          <tr key={role.templateKey}>
                            <td className="px-3 py-2">
                              <Input
                                aria-label={`Nome do papel ${index + 1}`}
                                value={role.name}
                                onChange={(event) => updateRole(index, { name: event.target.value })}
                                className="h-9"
                                maxLength={60}
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                aria-label={`Custo por hora de ${role.name}`}
                                inputMode="decimal"
                                value={role.costInput}
                                onChange={(event) => updateRole(index, { costInput: event.target.value })}
                                className="h-9 w-36"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <FieldHint>
                    O custo/hora é interno (o que o papel custa para a sua empresa), não o preço cobrado do cliente.
                  </FieldHint>
                </div>
              </CardContent>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <CardHeader>
                <CardTitle>Capacidade e time</CardTitle>
                <CardDescription>
                  Como o cronograma é calculado: capacidade por sprint = pessoas × horas/semana × semanas da sprint.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="sprintWeeks">Duração da sprint (semanas)</Label>
                    <Input
                      id="sprintWeeks"
                      type="number"
                      min={1}
                      max={4}
                      value={sprintWeeks}
                      onChange={(event) => setSprintWeeks(event.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="hoursPerWeek">Horas faturáveis por pessoa/semana</Label>
                    <Input
                      id="hoursPerWeek"
                      type="number"
                      min={1}
                      max={60}
                      value={hoursPerWeek}
                      onChange={(event) => setHoursPerWeek(event.target.value)}
                    />
                    <FieldHint>Padrão: 32 h (80% de uma jornada de 40 h).</FieldHint>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-900">Pessoas por papel (time sugerido)</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {roles.map((role, index) => (
                      <div key={role.templateKey} className="rounded-lg border border-slate-200 p-3">
                        <Label htmlFor={`people-${role.templateKey}`} className="mb-1 text-xs text-slate-500">
                          {role.name}
                        </Label>
                        <Input
                          id={`people-${role.templateKey}`}
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={role.peopleInput}
                          onChange={(event) => updateRole(index, { peopleInput: event.target.value })}
                          className="h-9"
                        />
                      </div>
                    ))}
                  </div>
                  <FieldHint>
                    Aceita frações (ex.: 0,5). Esse time é a sugestão inicial ao gerar uma estimativa — você pode ajustar
                    no painel de cada projeto. Papéis com horas precisam de pelo menos uma pessoa alocada.
                  </FieldHint>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                  <input
                    type="checkbox"
                    checked={includeSampleKnowledge}
                    onChange={(event) => setIncludeSampleKnowledge(event.target.checked)}
                    className="mt-0.5 size-4 accent-indigo-600"
                  />
                  <span>
                    <strong className="text-slate-900">Incluir 2 cases de exemplo na base de conhecimento</strong>
                    <span className="block text-slate-600">
                      Projetos fictícios (portal do associado e app de field service) para você testar o RAG desde o
                      início. Você pode removê-los em Configurações.
                    </span>
                  </span>
                </label>

                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                  O catálogo padrão com 10 entregáveis (descoberta, UX/UI, backend, frontend, mobile, integrações, QA,
                  DevOps…) é criado automaticamente com horas-base para um projeto de complexidade média.
                </p>
              </CardContent>
            </>
          ) : null}

          <div className="flex flex-col gap-3 border-t border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-red-700" role="alert">
              {error}
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              {step > 0 ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    setStep((current) => current - 1);
                  }}
                  disabled={submitting}
                >
                  <ArrowLeft /> Voltar
                </Button>
              ) : null}
              {step < STEPS.length - 1 ? (
                <Button variant="primary" onClick={goNext}>
                  Continuar <ArrowRight />
                </Button>
              ) : (
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? <Loader2 className="animate-spin" /> : <Check />}
                  {submitting ? "Configurando…" : "Concluir e ir ao dashboard"}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}
