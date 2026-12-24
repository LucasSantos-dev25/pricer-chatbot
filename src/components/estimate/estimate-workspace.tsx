"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  Gauge,
  ListChecks,
  Loader2,
  Percent,
  Plus,
  Receipt,
  Save,
  ShieldAlert,
  Trash2,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DeleteEstimateButton } from "@/components/estimate/delete-estimate-button";
import { EstimateCharts } from "@/components/estimate/estimate-charts";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { EstimateStatus, StoredDeliverable, StoredRisk, StoredSource } from "@/lib/db/schema";
import {
  calculateEstimate,
  EngineValidationError,
  type Complexity,
  type EstimateResult,
  type PricingConfig,
  type Role,
} from "@/lib/engine";
import { formatBRL, formatDate, formatHours, formatPercentFromBp } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface WorkspaceEstimate {
  id: string;
  title: string;
  clientName: string | null;
  status: EstimateStatus;
  summary: string | null;
  deliverables: StoredDeliverable[];
  team: Array<{ roleId: string; people: number }>;
  assumptions: string[];
  exclusions: string[];
  risks: StoredRisk[];
  sources: StoredSource[];
  totals: EstimateResult;
  createdAt: string;
  finalizedAt: string | null;
}

export interface EstimateWorkspaceProps {
  estimate: WorkspaceEstimate;
  pricing: { config: PricingConfig; roles: Role[] };
  org: { id: string; name: string; brandColor: string; isDemo: boolean };
}

const STATUS_META: Record<EstimateStatus, { label: string; variant: BadgeProps["variant"] }> = {
  clarifying: { label: "Em clarificação", variant: "warning" },
  generating: { label: "Gerando", variant: "warning" },
  review: { label: "Em revisão", variant: "brand" },
  final: { label: "Finalizada", variant: "success" },
};

const IMPACT_META: Record<Complexity, { label: string; variant: BadgeProps["variant"] }> = {
  low: { label: "Impacto baixo", variant: "success" },
  medium: { label: "Impacto médio", variant: "warning" },
  high: { label: "Impacto alto", variant: "danger" },
};

type TabKey = "assumptions" | "exclusions" | "risks" | "sources";

function snapshotOf(
  title: string,
  clientName: string,
  deliverables: StoredDeliverable[],
  team: Array<{ roleId: string; people: number }>,
): string {
  return JSON.stringify({ title: title.trim(), clientName: clientName.trim(), deliverables, team });
}

export function EstimateWorkspace({ estimate, pricing, org }: EstimateWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { config, roles } = pricing;

  const [title, setTitle] = useState(estimate.title);
  const [clientName, setClientName] = useState(estimate.clientName ?? "");
  const [deliverables, setDeliverables] = useState<StoredDeliverable[]>(estimate.deliverables);
  const [teamMap, setTeamMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(roles.map((role) => [role.id, estimate.team.find((member) => member.roleId === role.id)?.people ?? 0])),
  );
  const [status, setStatus] = useState<EstimateStatus>(estimate.status);
  const [finalizedAt, setFinalizedAt] = useState<string | null>(estimate.finalizedAt);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshotOf(estimate.title, estimate.clientName ?? "", estimate.deliverables, estimate.team),
  );
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [tab, setTab] = useState<TabKey>("assumptions");
  const [apiIssues, setApiIssues] = useState<string[]>([]);

  const team = useMemo(
    () => roles.map((role) => ({ roleId: role.id, people: teamMap[role.id] ?? 0 })),
    [roles, teamMap],
  );

  const currentSnapshot = useMemo(() => snapshotOf(title, clientName, deliverables, team), [title, clientName, deliverables, team]);
  const dirty = currentSnapshot !== savedSnapshot;

  const engineState = useMemo(() => {
    try {
      const result = calculateEstimate({
        config,
        roles,
        deliverables: deliverables.map((deliverable) => ({
          id: deliverable.id,
          name: deliverable.name,
          description: deliverable.description,
          complexity: deliverable.complexity,
          hoursByRole: deliverable.hoursByRole,
        })),
        team,
      });
      return { result, issues: [] as string[] };
    } catch (error) {
      if (error instanceof EngineValidationError) {
        return { result: null, issues: error.issues };
      }
      return { result: null, issues: [error instanceof Error ? error.message : "Erro ao calcular a estimativa."] };
    }
  }, [config, roles, deliverables, team]);

  const result = engineState.result;
  const issues = [...engineState.issues, ...apiIssues];

  function updateDeliverable(id: string, patch: Partial<StoredDeliverable>) {
    setApiIssues([]);
    setDeliverables((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function updateHours(id: string, roleId: string, raw: string) {
    const parsed = raw === "" ? 0 : Math.floor(Number(raw));
    const hours = Number.isFinite(parsed) ? Math.max(0, Math.min(5_000, parsed)) : 0;
    setApiIssues([]);
    setDeliverables((current) =>
      current.map((item) =>
        item.id === id ? { ...item, hoursByRole: { ...item.hoursByRole, [roleId]: hours } } : item,
      ),
    );
  }

  function addDeliverable() {
    setApiIssues([]);
    setDeliverables((current) => {
      let id = `d-${Date.now().toString(36)}`;
      while (current.some((item) => item.id === id)) id = `${id}x`;
      return [
        ...current,
        {
          id,
          name: "Novo entregável",
          description: "",
          complexity: "medium",
          hoursByRole: {},
        },
      ];
    });
  }

  function removeDeliverable(id: string) {
    setApiIssues([]);
    setDeliverables((current) => (current.length <= 1 ? current : current.filter((item) => item.id !== id)));
  }

  function updatePeople(roleId: string, raw: string) {
    const parsed = raw === "" ? 0 : Math.round(Number(raw) * 100) / 100;
    const people = Number.isFinite(parsed) ? Math.max(0, Math.min(50, parsed)) : 0;
    setApiIssues([]);
    setTeamMap((current) => ({ ...current, [roleId]: people }));
  }

  async function persist(options: { finalize?: boolean; silent?: boolean } = {}): Promise<boolean> {
    if (!engineState.result) {
      toast(engineState.issues[0] ?? "Corrija as pendências antes de salvar.", "error");
      return false;
    }
    const response = await fetch(`/api/estimates/${estimate.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || "Estimativa sem título",
        clientName: clientName.trim() || null,
        deliverables: deliverables.map((deliverable) => ({
          id: deliverable.id,
          name: deliverable.name.trim() || "Entregável sem nome",
          description: deliverable.description,
          complexity: deliverable.complexity,
          hoursByRole: deliverable.hoursByRole,
        })),
        team,
        ...(options.finalize ? { finalize: true } : {}),
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
      issues?: string[];
      status?: EstimateStatus;
    };

    if (!response.ok) {
      const message = data.message ?? "Não foi possível salvar as alterações.";
      setApiIssues(data.issues?.length ? data.issues : [message]);
      toast(message, "error");
      return false;
    }

    setApiIssues([]);
    setSavedSnapshot(currentSnapshot);
    if (options.finalize) {
      setStatus("final");
      setFinalizedAt(new Date().toISOString());
    }
    if (!options.silent) {
      toast(options.finalize ? "Estimativa finalizada e salva!" : "Alterações salvas.", "success");
    }
    router.refresh();
    return true;
  }

  async function handleSave() {
    setSaving(true);
    try {
      await persist();
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalize() {
    setFinalizing(true);
    try {
      await persist({ finalize: true });
    } finally {
      setFinalizing(false);
    }
  }

  async function handleDownloadPdf() {
    setDownloading(true);
    try {
      if (dirty) {
        const saved = await persist({ silent: true });
        if (!saved) return;
        toast("Alterações salvas antes de gerar o PDF.", "info");
      }
      const link = document.createElement("a");
      link.href = `/api/estimates/${estimate.id}/pdf`;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(false);
    }
  }

  const statusMeta = STATUS_META[status];
  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: "assumptions", label: "Premissas", count: estimate.assumptions.length },
    { key: "exclusions", label: "Exclusões", count: estimate.exclusions.length },
    { key: "risks", label: "Riscos", count: estimate.risks.length },
    { key: "sources", label: "Fontes", count: estimate.sources.length },
  ];

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Link href="/dashboard" className="inline-flex items-center gap-1 hover:text-slate-900">
                <ArrowLeft className="size-3.5" /> Dashboard
              </Link>
              <span>/</span>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              {status === "final" && finalizedAt ? (
                <span>Finalizada em {formatDate(finalizedAt)}</span>
              ) : (
                <span>Rascunho em revisão</span>
              )}
              {dirty ? <span className="font-medium text-amber-700">· Alterações não salvas</span> : null}
            </div>
            <Label htmlFor="estimate-title" className="sr-only">
              Título da estimativa
            </Label>
            <input
              id="estimate-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setApiIssues([]);
              }}
              maxLength={120}
              className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-2xl font-bold tracking-tight text-slate-900 hover:border-slate-200 focus:border-indigo-400 focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Cliente:</span>
              <input
                aria-label="Nome do cliente"
                value={clientName}
                onChange={(event) => {
                  setClientName(event.target.value);
                  setApiIssues([]);
                }}
                placeholder="Não informado"
                maxLength={120}
                className="w-64 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm text-slate-800 placeholder:text-slate-400 hover:border-slate-200 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            {estimate.summary ? (
              <p className="mt-3 max-w-4xl border-l-2 border-slate-200 pl-3 text-sm leading-relaxed text-slate-600">
                {estimate.summary}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={handleSave} disabled={saving || finalizing || !dirty || !result}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Salvando…" : dirty ? "Salvar" : "Salvo"}
            </Button>
            {status !== "final" ? (
              <Button variant="primary" onClick={handleFinalize} disabled={finalizing || saving || !result}>
                {finalizing ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                {finalizing ? "Finalizando…" : "Finalizar"}
              </Button>
            ) : null}
            <Button variant="default" onClick={handleDownloadPdf} disabled={downloading || !result}>
              {downloading ? <Loader2 className="animate-spin" /> : <FileDown />}
              {downloading ? "Preparando…" : "Baixar PDF"}
            </Button>
            <DeleteEstimateButton estimateId={estimate.id} title={title || estimate.title} redirectTo="/dashboard" variant="outline" />
          </div>
        </div>
      </div>

      {/* Erros de validação / API */}
      {issues.length > 0 ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Não foi possível calcular com os valores atuais</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {issues.map((issue, index) => (
                  <li key={index}>{issue}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {/* KPIs */}
      {result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 xl:col-span-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-indigo-700 uppercase">
                <Wallet className="size-3.5" /> Preço recomendado
              </p>
              <p className="mt-1.5 text-3xl font-bold tracking-tight text-indigo-700">
                {formatBRL(result.totals.priceCents)}
              </p>
              <p className="mt-1 text-xs text-indigo-700/80">
                Margem de {formatPercentFromBp(config.marginBp)} · {formatHours(result.totals.adjustedHours)} ajustadas
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Faixa estimada</p>
              <p className="mt-1.5 text-sm font-bold text-slate-900">{formatBRL(result.totals.priceLowCents)}</p>
              <p className="text-sm font-bold text-slate-900">a {formatBRL(result.totals.priceHighCents)}</p>
              <p className="mt-1 text-xs text-slate-500">Otimista 0,85× · pessimista 1,30×</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <Clock className="size-3.5" /> Prazo
              </p>
              <p className="mt-1.5 text-lg font-bold text-slate-900">
                {result.schedule.sprints} {result.schedule.sprints === 1 ? "sprint" : "sprints"}
              </p>
              <p className="text-sm font-semibold text-slate-700">
                {result.schedule.weeks} {result.schedule.weeks === 1 ? "semana" : "semanas"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {result.schedule.bottlenecks.length > 0
                  ? `Gargalo: ${result.schedule.bottlenecks
                      .map((roleId) => roles.find((role) => role.id === roleId)?.name ?? "Papel")
                      .join(", ")}`
                  : `Capacidade: ${formatHours(result.schedule.capacityPerSprint)}/sprint`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <Percent className="size-3.5" /> Margem
              </p>
              <p className="mt-1.5 text-lg font-bold text-slate-900">{formatBRL(result.totals.marginCents)}</p>
              <p className="text-xs text-slate-500">{formatPercentFromBp(config.marginBp)} do preço</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <Receipt className="size-3.5" /> Custo interno / impostos
              </p>
              <p className="mt-1.5 text-sm font-bold text-slate-900">{formatBRL(result.totals.totalCostCents)}</p>
              <p className="text-xs text-slate-500">
                Impostos {formatBRL(result.totals.taxCents)} ({formatPercentFromBp(config.taxBp)})
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Direto {formatBRL(result.totals.directCostCents)} + cont. {formatBRL(result.totals.contingencyCents)} +
                overhead {formatBRL(result.totals.overheadCents)}
              </p>
            </div>
          </div>

          <EstimateCharts result={result} brandColor={org.brandColor} />
        </>
      ) : null}

      {/* Editor de entregáveis */}
      <Card>
        <CardHeader className="flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Entregáveis e horas por papel</CardTitle>
            <CardDescription>
              Ajuste as horas inteiras de cada papel. O preço e o prazo são recalculados ao vivo pelo mesmo motor do
              servidor.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={addDeliverable} className="self-start">
            <Plus /> Adicionar entregável
          </Button>
        </CardHeader>
        <CardContent>
          <div className="thin-scroll -mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[900px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-slate-500 uppercase">
                  <th className="sticky left-0 z-10 bg-white pb-2 pr-4 font-medium">Entregável</th>
                  {roles.map((role) => (
                    <th key={role.id} className="px-2 pb-2 text-center font-medium">
                      <span className="block text-slate-700 normal-case">{role.name}</span>
                      <span className="block text-[10px] font-normal text-slate-400 normal-case">
                        {formatBRL(role.costPerHourCents)}/h
                      </span>
                    </th>
                  ))}
                  <th className="px-2 pb-2 text-right font-medium">Total</th>
                  <th className="pb-2 pl-2" />
                </tr>
              </thead>
              <tbody>
                {deliverables.map((deliverable) => {
                  const directHours = Object.values(deliverable.hoursByRole).reduce((sum, value) => sum + value, 0);
                  const adjusted = Math.round(((directHours * (10_000 + config.contingencyBp)) / 10_000) * 100) / 100;
                  return (
                    <tr key={deliverable.id} className="border-t border-slate-100 align-top">
                      <td className="sticky left-0 z-10 min-w-[240px] border-t border-slate-100 bg-white py-2 pr-4">
                        <Input
                          aria-label="Nome do entregável"
                          value={deliverable.name}
                          onChange={(event) => updateDeliverable(deliverable.id, { name: event.target.value })}
                          className="h-9 font-medium"
                          maxLength={120}
                        />
                        {deliverable.description ? (
                          <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-500">{deliverable.description}</p>
                        ) : null}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">Complexidade</span>
                          <Select
                            aria-label={`Complexidade de ${deliverable.name}`}
                            value={deliverable.complexity}
                            onChange={(event) =>
                              updateDeliverable(deliverable.id, { complexity: event.target.value as Complexity })
                            }
                            className="h-7 w-24 px-2 py-0 text-xs"
                          >
                            <option value="low">Baixa</option>
                            <option value="medium">Média</option>
                            <option value="high">Alta</option>
                          </Select>
                        </div>
                      </td>
                      {roles.map((role) => (
                        <td key={role.id} className="border-t border-slate-100 px-1.5 py-2 text-center">
                          <Input
                            aria-label={`Horas de ${role.name} em ${deliverable.name}`}
                            type="number"
                            min={0}
                            max={5_000}
                            step={1}
                            value={deliverable.hoursByRole[role.id] ?? 0}
                            onChange={(event) => updateHours(deliverable.id, role.id, event.target.value)}
                            className="mx-auto h-9 w-[72px] px-2 text-center text-sm"
                          />
                        </td>
                      ))}
                      <td className="border-t border-slate-100 px-2 py-3 text-right whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{formatHours(directHours)}</p>
                        <p className="text-[11px] text-slate-500">ajust. {formatHours(adjusted)}</p>
                      </td>
                      <td className="border-t border-slate-100 py-2 pl-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeDeliverable(deliverable.id)}
                          disabled={deliverables.length <= 1}
                          title="Remover entregável"
                          aria-label={`Remover entregável ${deliverable.name}`}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            As horas ajustadas aplicam a contingência de {formatPercentFromBp(config.contingencyBp)}. A coluna de cada
            papel usa o custo/hora do rate card da organização ({formatBRL(roles[0]?.costPerHourCents ?? 0)} a{" "}
            {formatBRL(Math.max(...roles.map((role) => role.costPerHourCents), 0))}).
          </p>
        </CardContent>
      </Card>

      {/* Time e capacidade */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gauge className="size-4 text-indigo-600" /> Time e capacidade
          </CardTitle>
          <CardDescription>
            Capacidade por sprint = pessoas × {config.hoursPerWeekPerPerson} h/semana × {config.sprintWeeks}{" "}
            {config.sprintWeeks === 1 ? "semana" : "semanas"}. Sprints = maior entre demanda total ÷ capacidade total e a
            necessidade de cada papel isoladamente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((role) => {
              const people = teamMap[role.id] ?? 0;
              const roleResult = result?.byRole.find((item) => item.roleId === role.id);
              const roleHours = deliverables.reduce((sum, item) => sum + (item.hoursByRole[role.id] ?? 0), 0);
              const adjustedHours = Math.round(((roleHours * (10_000 + config.contingencyBp)) / 10_000) * 100) / 100;
              const capacityPerSprint = Math.round(people * config.hoursPerWeekPerPerson * config.sprintWeeks * 100) / 100;
              const isBottleneck = result?.schedule.bottlenecks.includes(role.id) ?? false;
              return (
                <div
                  key={role.id}
                  className={cn(
                    "rounded-lg border p-3.5",
                    isBottleneck ? "border-amber-300 bg-amber-50/60" : "border-slate-200 bg-white",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{role.name}</p>
                      <p className="text-xs text-slate-500">{formatBRL(role.costPerHourCents)}/h · custo interno</p>
                    </div>
                    {isBottleneck ? <Badge variant="warning">Gargalo</Badge> : null}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Label htmlFor={`people-${role.id}`} className="mb-0 w-16 text-xs text-slate-500">
                      Pessoas
                    </Label>
                    <Input
                      id={`people-${role.id}`}
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={people}
                      onChange={(event) => updatePeople(role.id, event.target.value)}
                      className="h-9 w-24"
                    />
                    <span className="text-xs text-slate-500">Capacidade {formatHours(capacityPerSprint)}/sprint</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Demanda: <strong className="text-slate-700">{formatHours(adjustedHours)}</strong> ajustadas
                    {roleResult ? ` · ${roleResult.sprintsNeeded} ${roleResult.sprintsNeeded === 1 ? "sprint" : "sprints"} necessárias` : ""}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Papéis com horas alocadas precisam de capacidade maior que zero. Frações como 0,5 são aceitas.
          </p>
        </CardContent>
      </Card>

      {/* Abas de contexto */}
      <Card>
        <CardContent className="pt-5">
          <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200 pb-2">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === item.key ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100",
                )}
              >
                {item.label} <span className="ml-1 text-xs opacity-70">{item.count}</span>
              </button>
            ))}
          </div>

          {tab === "assumptions" ? (
            estimate.assumptions.length > 0 ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {estimate.assumptions.map((item, index) => (
                  <li key={index} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    <ListChecks className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Nenhuma premissa registrada.</p>
            )
          ) : null}

          {tab === "exclusions" ? (
            estimate.exclusions.length > 0 ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {estimate.exclusions.map((item, index) => (
                  <li key={index} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    <Ban className="mt-0.5 size-4 shrink-0 text-slate-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Nenhuma exclusão registrada.</p>
            )
          ) : null}

          {tab === "risks" ? (
            estimate.risks.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {estimate.risks.map((risk, index) => {
                  const impact = IMPACT_META[risk.impact] ?? IMPACT_META.medium;
                  return (
                    <div key={index} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold text-slate-900">{risk.description}</p>
                        <Badge variant={impact.variant}>{impact.label}</Badge>
                      </div>
                      {risk.mitigation ? (
                        <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-600">
                          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-slate-400" />
                          <span>
                            <strong className="font-medium text-slate-700">Mitigação:</strong> {risk.mitigation}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Nenhum risco registrado.</p>
            )
          ) : null}

          {tab === "sources" ? (
            estimate.sources.length > 0 ? (
              <div className="space-y-3">
                {estimate.sources.map((source, index) => (
                  <div key={index} className="border-l-2 border-indigo-500 pl-3">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <BookOpen className="size-3.5 text-indigo-600" /> {source.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{source.excerpt}</p>
                  </div>
                ))}
                <p className="text-xs text-slate-400">
                  Trechos recuperados da base de conhecimento da organização; as citações foram validadas contra as
                  fontes fornecidas ao modelo.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Nenhuma fonte da base de conhecimento foi citada para esta estimativa — o modelo só cita trechos que
                recebeu e considerou relevantes.
              </p>
            )
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>
          Estimativa não vinculante, baseada nas premissas acima; não constitui proposta comercial. Criada em{" "}
          {formatDate(estimate.createdAt)}.
        </span>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <ArrowLeft /> Voltar ao dashboard
        </Link>
      </div>
    </div>
  );
}
