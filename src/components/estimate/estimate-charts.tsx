"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EstimateResult } from "@/lib/engine/types";
import { formatBRL, formatHours } from "@/lib/format";

const ROLE_COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6"];
const COMPOSITION_COLORS = ["#94A3B8", "#F59E0B", "#4F46E5"];

const brlFromReais = (value: unknown) => formatBRL(Math.round(Number(value) * 100));

export function EstimateCharts({ result, brandColor }: { result: EstimateResult; brandColor: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const roleData = result.byRole
    .filter((role) => role.hours > 0)
    .map((role) => ({
      name: role.roleName,
      custo: role.adjustedCostCents / 100,
    }));

  const compositionData = [
    { name: "Custo total", value: result.totals.totalCostCents / 100 },
    { name: "Impostos", value: result.totals.taxCents / 100 },
    { name: "Margem", value: result.totals.marginCents / 100 },
  ];

  const capacityData = result.byRole
    .filter((role) => role.hours > 0)
    .map((role) => ({
      name: role.roleName,
      "Horas ajustadas": role.adjustedHours,
      "Capacidade por sprint": role.capacityPerSprint,
    }));

  const sprints = result.schedule.sprints;
  const timelineData = Array.from({ length: sprints }, (_, index) => {
    const row: Record<string, string | number> = { name: `Sprint ${index + 1}` };
    for (const role of result.byRole) {
      if (role.hours > 0) {
        row[role.roleName] = Math.round((role.adjustedHours / sprints) * 10) / 10;
      }
    }
    return row;
  });
  const activeRoles = result.byRole.filter((role) => role.hours > 0);

  if (!mounted) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-72 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Custo por papel</CardTitle>
          <CardDescription>Custo direto ajustado pela contingência (R$).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleData} margin={{ top: 8, right: 8, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} interval={0} angle={-12} textAnchor="end" height={48} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} tickFormatter={(value) => `${Math.round(Number(value) / 1000)} mil`} width={48} />
                <Tooltip formatter={brlFromReais} />
                <Bar dataKey="custo" name="Custo ajustado" radius={[6, 6, 0, 0]} fill={brandColor} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Composição do preço</CardTitle>
          <CardDescription>Custo total + impostos + margem = preço recomendado.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={compositionData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="#FFFFFF"
                >
                  {compositionData.map((entry, index) => (
                    <Cell key={entry.name} fill={COMPOSITION_COLORS[index % COMPOSITION_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={brlFromReais} />
                <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Demanda x capacidade por sprint</CardTitle>
          <CardDescription>Horas ajustadas do papel comparadas à capacidade do time em uma sprint.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={capacityData} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} tickFormatter={(value) => `${value} h`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} width={78} />
                <Tooltip formatter={(value) => formatHours(Number(value))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Horas ajustadas" fill={brandColor} radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="Capacidade por sprint" fill="#CBD5E1" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Linha do tempo de sprints</CardTitle>
          <CardDescription>
            Distribuição uniforme das horas ajustadas por papel ao longo de {sprints} {sprints === 1 ? "sprint" : "sprints"}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} tickFormatter={(value) => `${value} h`} width={44} />
                <Tooltip formatter={(value) => formatHours(Number(value))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {activeRoles.map((role, index) => (
                  <Bar
                    key={role.roleId}
                    dataKey={role.roleName}
                    stackId="sprints"
                    fill={ROLE_COLORS[index % ROLE_COLORS.length]}
                    radius={index === activeRoles.length - 1 ? [4, 4, 0, 0] : undefined}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
