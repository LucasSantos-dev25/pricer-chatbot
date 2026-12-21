"use client";

import { Loader2, RotateCcw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_PRICING_CONFIG, DEFAULT_ROLE_SEEDS } from "@/lib/seed/aurora";
import { formatBpInput, formatCentsInput, parseBRLToCents, parsePercentToBp } from "@/lib/utils";

export interface SettingsRole {
  id: string;
  name: string;
  costPerHourCents: number;
  defaultPeople: number;
}

export interface SettingsFormProps {
  disabled: boolean;
  org: {
    name: string;
    brandColor: string;
    overheadBp: number;
    taxBp: number;
    marginBp: number;
    contingencyBp: number;
    sprintWeeks: number;
    hoursPerWeekPerPerson: number;
  };
  roles: SettingsRole[];
}

export function SettingsForm({ disabled, org, roles }: SettingsFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState(org.name);
  const [brandColor, setBrandColor] = useState(org.brandColor);
  const [overhead, setOverhead] = useState(formatBpInput(org.overheadBp));
  const [tax, setTax] = useState(formatBpInput(org.taxBp));
  const [margin, setMargin] = useState(formatBpInput(org.marginBp));
  const [contingency, setContingency] = useState(formatBpInput(org.contingencyBp));
  const [sprintWeeks, setSprintWeeks] = useState(String(org.sprintWeeks));
  const [hoursPerWeek, setHoursPerWeek] = useState(String(org.hoursPerWeekPerPerson));
  const [roleDrafts, setRoleDrafts] = useState(() =>
    roles.map((role) => ({
      id: role.id,
      name: role.name,
      costInput: formatCentsInput(role.costPerHourCents),
      peopleInput: String(role.defaultPeople),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function resetExample() {
    setOverhead(formatBpInput(DEFAULT_PRICING_CONFIG.overheadBp));
    setTax(formatBpInput(DEFAULT_PRICING_CONFIG.taxBp));
    setMargin(formatBpInput(DEFAULT_PRICING_CONFIG.marginBp));
    setContingency(formatBpInput(DEFAULT_PRICING_CONFIG.contingencyBp));
    setSprintWeeks(String(DEFAULT_PRICING_CONFIG.sprintWeeks));
    setHoursPerWeek(String(DEFAULT_PRICING_CONFIG.hoursPerWeekPerPerson));
    setRoleDrafts((current) =>
      current.map((role, index) => {
        const seed = DEFAULT_ROLE_SEEDS.find((item) => item.name === role.name) ?? DEFAULT_ROLE_SEEDS[index];
        if (!seed) return role;
        return {
          ...role,
          costInput: formatCentsInput(seed.costPerHourCents),
          peopleInput: String(seed.defaultPeople),
        };
      }),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setError(null);

    if (name.trim().length < 2) return setError("Informe o nome da empresa.");
    if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) return setError("Use uma cor hexadecimal no formato #RRGGBB.");
    const config = {
      overheadBp: parsePercentToBp(overhead),
      taxBp: parsePercentToBp(tax),
      marginBp: parsePercentToBp(margin),
      contingencyBp: parsePercentToBp(contingency),
      sprintWeeks: Number(sprintWeeks),
      hoursPerWeekPerPerson: Number(hoursPerWeek),
    };
    if (Object.values(config).some((value) => value === null || Number.isNaN(value))) {
      return setError("Preencha todos os percentuais, semanas de sprint e horas semanais com valores válidos.");
    }
    if ((config.marginBp ?? 0) + (config.taxBp ?? 0) >= 10_000) return setError("Margem + imposto deve ser menor que 100%.");
    if (!Number.isInteger(config.sprintWeeks) || (config.sprintWeeks ?? 0) < 1 || (config.sprintWeeks ?? 0) > 4) {
      return setError("A sprint deve ter um número inteiro de 1 a 4 semanas.");
    }
    const parsedRoles = roleDrafts.map((role) => ({
      id: role.id,
      name: role.name.trim(),
      costPerHourCents: parseBRLToCents(role.costInput),
      defaultPeople: Number(role.peopleInput),
    }));
    for (const role of parsedRoles) {
      if (!role.name) return setError("Todo papel precisa de um nome.");
      if (role.costPerHourCents === null || role.costPerHourCents <= 0) return setError(`Custo/hora inválido para "${role.name}".`);
      if (!Number.isFinite(role.defaultPeople) || role.defaultPeople < 0 || role.defaultPeople > 50) {
        return setError(`Pessoas sugeridas inválidas para "${role.name}".`);
      }
    }

    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          brandColor,
          config,
          roles: parsedRoles,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data.message ?? "Não foi possível salvar as configurações.");
      toast("Configurações salvas. Novas estimativas usarão estes valores.", "success");
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Erro inesperado ao salvar.";
      setError(message);
      toast(message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>Empresa, precificação e rate card</CardTitle>
          <CardDescription>
            {disabled
              ? "Somente leitura no modo demonstração."
              : "Estas configurações valem para novas estimativas. Estimativas já criadas mantêm o snapshot da época."}
          </CardDescription>
        </div>
        {!disabled ? (
          <Button variant="ghost" size="sm" onClick={resetExample} className="self-start">
            <RotateCcw /> Valores de exemplo
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <Label htmlFor="settings-name">Nome da empresa</Label>
              <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} disabled={disabled} maxLength={80} />
            </div>
            <div>
              <Label htmlFor="settings-color">Cor da marca</Label>
              <div className="flex items-center gap-2">
                <input
                  id="settings-color"
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : "#4F46E5"}
                  onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                  disabled={disabled}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 disabled:cursor-not-allowed"
                />
                <Input
                  aria-label="Cor hexadecimal"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                  disabled={disabled}
                  className="font-mono"
                  maxLength={7}
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Configuração de preço</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div>
                <Label htmlFor="settings-overhead">Overhead (%)</Label>
                <Input id="settings-overhead" inputMode="decimal" value={overhead} onChange={(e) => setOverhead(e.target.value)} disabled={disabled} />
              </div>
              <div>
                <Label htmlFor="settings-tax">Impostos (%)</Label>
                <Input id="settings-tax" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} disabled={disabled} />
              </div>
              <div>
                <Label htmlFor="settings-margin">Margem (%)</Label>
                <Input id="settings-margin" inputMode="decimal" value={margin} onChange={(e) => setMargin(e.target.value)} disabled={disabled} />
              </div>
              <div>
                <Label htmlFor="settings-contingency">Contingência (%)</Label>
                <Input
                  id="settings-contingency"
                  inputMode="decimal"
                  value={contingency}
                  onChange={(e) => setContingency(e.target.value)}
                  disabled={disabled}
                />
              </div>
              <div>
                <Label htmlFor="settings-sprint">Sprint (semanas)</Label>
                <Input
                  id="settings-sprint"
                  type="number"
                  min={1}
                  max={4}
                  value={sprintWeeks}
                  onChange={(e) => setSprintWeeks(e.target.value)}
                  disabled={disabled}
                />
              </div>
              <div>
                <Label htmlFor="settings-hours">Horas/semana</Label>
                <Input
                  id="settings-hours"
                  type="number"
                  min={1}
                  max={60}
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(e.target.value)}
                  disabled={disabled}
                />
              </div>
            </div>
            <FieldHint>
              Preço = custo total ÷ (1 − margem − impostos). Custo total = custo direto × (1 + contingência) × (1 + overhead).
            </FieldHint>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Rate card</h3>
            <div className="thin-scroll -mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="pb-2 pr-3 font-medium">Papel</th>
                    <th className="pb-2 pr-3 font-medium">Custo/hora (R$)</th>
                    <th className="pb-2 font-medium">Pessoas sugeridas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roleDrafts.map((role, index) => (
                    <tr key={role.id}>
                      <td className="py-2 pr-3">
                        <Input
                          aria-label={`Nome do papel ${index + 1}`}
                          value={role.name}
                          onChange={(e) =>
                            setRoleDrafts((current) =>
                              current.map((item) => (item.id === role.id ? { ...item, name: e.target.value } : item)),
                            )
                          }
                          disabled={disabled}
                          className="h-9"
                          maxLength={60}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <Input
                          aria-label={`Custo por hora de ${role.name}`}
                          inputMode="decimal"
                          value={role.costInput}
                          onChange={(e) =>
                            setRoleDrafts((current) =>
                              current.map((item) => (item.id === role.id ? { ...item, costInput: e.target.value } : item)),
                            )
                          }
                          disabled={disabled}
                          className="h-9 w-32"
                        />
                      </td>
                      <td className="py-2">
                        <Input
                          aria-label={`Pessoas sugeridas para ${role.name}`}
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={role.peopleInput}
                          onChange={(e) =>
                            setRoleDrafts((current) =>
                              current.map((item) => (item.id === role.id ? { ...item, peopleInput: e.target.value } : item)),
                            )
                          }
                          disabled={disabled}
                          className="h-9 w-24"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
              {error}
            </p>
          ) : null}

          {!disabled ? (
            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                {saving ? "Salvando…" : "Salvar configurações"}
              </Button>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
