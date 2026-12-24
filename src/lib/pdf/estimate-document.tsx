import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import * as React from "react";
import type { EstimateResult } from "../engine/types";
import type {
  EstimateSnapshot,
  EstimateStatus,
  StoredDeliverable,
  StoredRisk,
  StoredSource,
} from "../db/schema";
import { formatBRL, formatDate, formatHours, formatPercentFromBp } from "../format";

export interface EstimatePdfData {
  org: { name: string; brandColor: string };
  estimate: {
    id: string;
    title: string;
    clientName: string | null;
    summary: string | null;
    status: EstimateStatus;
    createdAt: Date;
    finalizedAt: Date | null;
    deliverables: StoredDeliverable[];
    assumptions: string[];
    exclusions: string[];
    risks: StoredRisk[];
    sources: StoredSource[];
    totals: EstimateResult | null;
    snapshot: EstimateSnapshot | null;
  };
}

const INK = "#0F172A";
const MUTED = "#64748B";
const BORDER = "#E2E8F0";
const SOFT = "#F8FAFC";

function normalizeHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#4F46E5";
}

function mixWithWhite(hex: string, amount: number): string {
  const value = normalizeHex(hex).slice(1);
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16));
  const mixed = channels.map((channel) => Math.round(channel + (255 - channel) * amount));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function monogram(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1);
  if (words.length === 0) return name.slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

const STATUS_LABEL: Record<EstimateStatus, string> = {
  clarifying: "Em clarificação",
  generating: "Gerando",
  review: "Em revisão",
  final: "Finalizada",
};

const COMPLEXITY_LABEL = { low: "Baixa", medium: "Média", high: "Alta" } as const;

function createStyles(brand: string) {
  const brandSoft = mixWithWhite(brand, 0.9);
  return StyleSheet.create({
    page: {
      paddingTop: 46,
      paddingBottom: 64,
      paddingHorizontal: 40,
      fontSize: 9.5,
      fontFamily: "Helvetica",
      color: INK,
      lineHeight: 1.45,
    },
    topBar: { position: "absolute", top: 0, left: 0, right: 0, height: 8, backgroundColor: brand },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
    headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    monogram: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: brand,
      color: "#FFFFFF",
      fontFamily: "Helvetica-Bold",
      fontSize: 13,
      textAlign: "center",
      paddingTop: 9,
    },
    orgName: { fontFamily: "Helvetica-Bold", fontSize: 11.5, color: INK },
    docKind: { fontSize: 8.5, color: MUTED, letterSpacing: 1.2, textTransform: "uppercase" },
    headerRight: { alignItems: "flex-end" },
    meta: { fontSize: 8.5, color: MUTED },
    statusPill: {
      marginTop: 3,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      backgroundColor: brandSoft,
      color: brand,
      fontFamily: "Helvetica-Bold",
      fontSize: 8,
    },
    title: { fontFamily: "Helvetica-Bold", fontSize: 19, lineHeight: 1.2, marginBottom: 3 },
    client: { fontSize: 10.5, color: MUTED, marginBottom: 14 },
    hero: {
      flexDirection: "row",
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 8,
      backgroundColor: SOFT,
      padding: 14,
      marginBottom: 16,
    },
    heroCell: { flex: 1, paddingRight: 10 },
    heroCellBorder: { borderLeftWidth: 1, borderLeftColor: BORDER, paddingLeft: 12 },
    heroLabel: { fontSize: 8, color: MUTED, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 4 },
    heroPrice: { fontFamily: "Helvetica-Bold", fontSize: 18, color: brand, lineHeight: 1.15 },
    heroValue: { fontFamily: "Helvetica-Bold", fontSize: 11.5, lineHeight: 1.25 },
    heroHint: { fontSize: 8, color: MUTED, marginTop: 3 },
    section: { marginBottom: 14 },
    sectionTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: 11,
      color: INK,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
      paddingBottom: 4,
      marginBottom: 8,
    },
    paragraph: { fontSize: 9.5, color: INK },
    tableHeader: {
      flexDirection: "row",
      backgroundColor: SOFT,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
      paddingVertical: 4,
      paddingHorizontal: 6,
    },
    tableRow: {
      flexDirection: "row",
      borderBottomWidth: 0.5,
      borderBottomColor: BORDER,
      paddingVertical: 5,
      paddingHorizontal: 6,
    },
    th: { fontFamily: "Helvetica-Bold", fontSize: 8, color: MUTED, textTransform: "uppercase" },
    td: { fontSize: 9 },
    tdMuted: { fontSize: 8, color: MUTED, marginTop: 1 },
    right: { textAlign: "right" },
    bold: { fontFamily: "Helvetica-Bold" },
    colName: { flex: 3.2, paddingRight: 8 },
    colSmall: { flex: 1, paddingRight: 6 },
    colNarrow: { flex: 0.8, paddingRight: 6 },
    colRight: { flex: 1.1, textAlign: "right" },
    compRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingHorizontal: 6 },
    compRowTotal: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: 6,
      paddingHorizontal: 6,
      borderTopWidth: 1,
      borderTopColor: BORDER,
      marginTop: 2,
      backgroundColor: brandSoft,
    },
    bulletRow: { flexDirection: "row", marginBottom: 3, paddingRight: 4 },
    bulletDot: { width: 10, fontSize: 9, color: brand },
    bulletText: { flex: 1, fontSize: 9.2 },
    riskCard: {
      borderWidth: 0.8,
      borderColor: BORDER,
      borderRadius: 5,
      padding: 7,
      marginBottom: 6,
    },
    riskTitle: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
    riskImpact: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: brand },
    sourceCard: { marginBottom: 6, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: brand },
    sourceTitle: { fontFamily: "Helvetica-Bold", fontSize: 9 },
    sourceExcerpt: { fontSize: 8.5, color: MUTED, marginTop: 1 },
    // `top` em vez de `bottom`: com `fixed` + `position: absolute`, `bottom` some em documentos multi-página no @react-pdf/renderer 4.9.2.
    footer: {
      position: "absolute",
      top: 800,
      left: 40,
      right: 40,
      borderTopWidth: 0.8,
      borderTopColor: BORDER,
      paddingTop: 6,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    footerText: { fontSize: 7.2, color: MUTED, flex: 1, paddingRight: 14 },
    pageNumber: { fontSize: 7.5, color: MUTED, width: 64, flexShrink: 0, textAlign: "right" },
    empty: { fontSize: 8.5, color: MUTED, fontStyle: "italic" },
  });
}

export function EstimateDocument({ data }: { data: EstimatePdfData }) {
  const brand = normalizeHex(data.org.brandColor);
  const styles = createStyles(brand);
  const { estimate, org } = data;
  const totals = estimate.totals;
  const snapshot = estimate.snapshot;
  const roleNameById = new Map((snapshot?.roles ?? []).map((role) => [role.id, role.name]));
  const config = snapshot?.config;

  const status = STATUS_LABEL[estimate.status];
  const issuedAt = estimate.finalizedAt ?? estimate.createdAt;

  return (
    <Document
      title={`${estimate.title} — Estimativa`}
      author={org.name}
      subject="Estimativa de projeto de software"
      creator="Pricer Chatbot"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.topBar} fixed />

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.monogram}>{monogram(org.name)}</Text>
            <View>
              <Text style={styles.orgName}>{org.name}</Text>
              <Text style={styles.docKind}>Estimativa de Projeto</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.meta}>Emitido em {formatDate(issuedAt)}</Text>
            <Text style={styles.statusPill}>{status}</Text>
          </View>
        </View>

        <Text style={styles.title}>{estimate.title}</Text>
        <Text style={styles.client}>
          {estimate.clientName ? `Cliente: ${estimate.clientName}` : "Cliente não informado"}
        </Text>

        {totals ? (
          <View style={styles.hero} wrap={false}>
            <View style={styles.heroCell}>
              <Text style={styles.heroLabel}>Preço recomendado</Text>
              <Text style={styles.heroPrice}>{formatBRL(totals.totals.priceCents)}</Text>
              <Text style={styles.heroHint}>Valores em reais (BRL)</Text>
            </View>
            <View style={{ ...styles.heroCell, ...styles.heroCellBorder }}>
              <Text style={styles.heroLabel}>Faixa estimada</Text>
              <Text style={styles.heroValue}>{formatBRL(totals.totals.priceLowCents)}</Text>
              <Text style={styles.heroValue}>a {formatBRL(totals.totals.priceHighCents)}</Text>
              <Text style={styles.heroHint}>Otimista (0,85×) a pessimista (1,30×)</Text>
            </View>
            <View style={{ ...styles.heroCell, ...styles.heroCellBorder }}>
              <Text style={styles.heroLabel}>Prazo</Text>
              <Text style={styles.heroValue}>
                {totals.schedule.sprints} {totals.schedule.sprints === 1 ? "sprint" : "sprints"} ·{" "}
                {totals.schedule.weeks} {totals.schedule.weeks === 1 ? "semana" : "semanas"}
              </Text>
              <Text style={styles.heroHint}>
                {formatHours(totals.totals.adjustedHours)} ajustadas · capacidade de{" "}
                {formatHours(totals.schedule.capacityPerSprint)}/sprint
              </Text>
            </View>
          </View>
        ) : null}

        {estimate.summary ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Resumo do escopo</Text>
            <Text style={styles.paragraph}>{estimate.summary}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Entregáveis</Text>
          <View style={styles.tableHeader} wrap={false}>
            <Text style={{ ...styles.th, ...styles.colName }}>Entregável</Text>
            <Text style={{ ...styles.th, ...styles.colSmall }}>Complexidade</Text>
            <Text style={{ ...styles.th, ...styles.colRight }}>Horas</Text>
          </View>
          {estimate.deliverables.map((deliverable) => {
            const hours = Object.values(deliverable.hoursByRole).reduce((sum, value) => sum + value, 0);
            const breakdown = totals?.byDeliverable.find((item) => item.id === deliverable.id);
            return (
              <View key={deliverable.id} style={styles.tableRow} wrap={false}>
                <View style={styles.colName}>
                  <Text style={{ ...styles.td, ...styles.bold }}>{deliverable.name}</Text>
                  {deliverable.description ? <Text style={styles.tdMuted}>{deliverable.description}</Text> : null}
                  <Text style={styles.tdMuted}>
                    {Object.entries(deliverable.hoursByRole)
                      .filter(([, roleHours]) => roleHours > 0)
                      .map(([roleId, roleHours]) => `${roleNameById.get(roleId) ?? "Papel"} ${roleHours} h`)
                      .join(" · ")}
                  </Text>
                </View>
                <Text style={{ ...styles.td, ...styles.colSmall }}>
                  {COMPLEXITY_LABEL[deliverable.complexity] ?? deliverable.complexity}
                </Text>
                <View style={styles.colRight}>
                  <Text style={{ ...styles.td, ...styles.bold }}>{formatHours(hours)}</Text>
                  {breakdown ? (
                    <Text style={styles.tdMuted}>ajust. {formatHours(breakdown.adjustedHours)}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
          {estimate.deliverables.length === 0 ? <Text style={styles.empty}>Nenhum entregável cadastrado.</Text> : null}
        </View>

        {totals && config ? (
          <>
            <View style={styles.section} break={false}>
              <Text style={styles.sectionTitle}>Investimento por papel</Text>
              <View style={styles.tableHeader} wrap={false}>
                <Text style={{ ...styles.th, ...styles.colName }}>Papel</Text>
                <Text style={{ ...styles.th, ...styles.colNarrow, ...styles.right }}>Pessoas</Text>
                <Text style={{ ...styles.th, ...styles.colNarrow, ...styles.right }}>Horas</Text>
                <Text style={{ ...styles.th, ...styles.colRight }}>Custo/h</Text>
                <Text style={{ ...styles.th, ...styles.colRight }}>Custo direto</Text>
              </View>
              {totals.byRole
                .filter((role) => role.hours > 0)
                .map((role) => (
                  <View key={role.roleId} style={styles.tableRow} wrap={false}>
                    <Text style={{ ...styles.td, ...styles.colName }}>{role.roleName}</Text>
                    <Text style={{ ...styles.td, ...styles.colNarrow, ...styles.right }}>{role.people}</Text>
                    <Text style={{ ...styles.td, ...styles.colNarrow, ...styles.right }}>
                      {formatHours(role.hours)}
                    </Text>
                    <Text style={{ ...styles.td, ...styles.colRight }}>{formatBRL(role.costPerHourCents)}</Text>
                    <Text style={{ ...styles.td, ...styles.colRight, ...styles.bold }}>
                      {formatBRL(role.directCostCents)}
                    </Text>
                  </View>
                ))}
            </View>

            <View style={styles.section} wrap={false}>
              <Text style={styles.sectionTitle}>Composição do preço</Text>
              <View style={styles.compRow}>
                <Text style={styles.td}>Custo direto ({formatHours(totals.totals.directHours)})</Text>
                <Text style={styles.td}>{formatBRL(totals.totals.directCostCents)}</Text>
              </View>
              <View style={styles.compRow}>
                <Text style={styles.td}>Contingência ({formatPercentFromBp(config.contingencyBp)})</Text>
                <Text style={styles.td}>{formatBRL(totals.totals.contingencyCents)}</Text>
              </View>
              <View style={styles.compRow}>
                <Text style={{ ...styles.td, ...styles.bold }}>Custo direto ajustado</Text>
                <Text style={{ ...styles.td, ...styles.bold }}>
                  {formatBRL(totals.totals.adjustedDirectCostCents)}
                </Text>
              </View>
              <View style={styles.compRow}>
                <Text style={styles.td}>Overhead ({formatPercentFromBp(config.overheadBp)})</Text>
                <Text style={styles.td}>{formatBRL(totals.totals.overheadCents)}</Text>
              </View>
              <View style={styles.compRow}>
                <Text style={{ ...styles.td, ...styles.bold }}>Custo total</Text>
                <Text style={{ ...styles.td, ...styles.bold }}>{formatBRL(totals.totals.totalCostCents)}</Text>
              </View>
              <View style={styles.compRow}>
                <Text style={styles.td}>Impostos ({formatPercentFromBp(config.taxBp)})</Text>
                <Text style={styles.td}>{formatBRL(totals.totals.taxCents)}</Text>
              </View>
              <View style={styles.compRow}>
                <Text style={styles.td}>Margem ({formatPercentFromBp(config.marginBp)})</Text>
                <Text style={styles.td}>{formatBRL(totals.totals.marginCents)}</Text>
              </View>
              <View style={styles.compRowTotal}>
                <Text style={{ ...styles.td, ...styles.bold }}>Preço recomendado</Text>
                <Text style={{ ...styles.td, ...styles.bold, color: brand }}>
                  {formatBRL(totals.totals.priceCents)}
                </Text>
              </View>
            </View>
          </>
        ) : null}

        {totals ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Cronograma</Text>
            <Text style={styles.paragraph}>
              {totals.schedule.sprints} {totals.schedule.sprints === 1 ? "sprint" : "sprints"} de{" "}
              {config?.sprintWeeks ?? "—"} {config?.sprintWeeks === 1 ? "semana" : "semanas"} ={" "}
              {totals.schedule.weeks} {totals.schedule.weeks === 1 ? "semana" : "semanas"}. Capacidade do time:{" "}
              {formatHours(totals.schedule.capacityPerSprint)} por sprint (
              {config ? formatHours(config.hoursPerWeekPerPerson) : "—"}/pessoa/semana).
            </Text>
            {totals.schedule.bottlenecks.length > 0 ? (
              <Text style={{ ...styles.paragraph, marginTop: 3 }}>
                Gargalo:{" "}
                {totals.schedule.bottlenecks.map((roleId) => roleNameById.get(roleId) ?? "Papel").join(", ")} —
                papel(éis) que determinam o prazo final.
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          {/* Cabeçalho + primeiro item juntos evitam título órfão no fim da página. */}
          <View wrap={false}>
            <Text style={styles.sectionTitle}>Premissas</Text>
            {estimate.assumptions.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{estimate.assumptions[0]}</Text>
              </View>
            ) : (
              <Text style={styles.empty}>Nenhuma premissa registrada.</Text>
            )}
          </View>
          {estimate.assumptions.slice(1).map((item, index) => (
            <View key={`assumption-${index + 1}`} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View wrap={false}>
            <Text style={styles.sectionTitle}>Exclusões</Text>
            {estimate.exclusions.length > 0 ? (
              <View style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{estimate.exclusions[0]}</Text>
              </View>
            ) : (
              <Text style={styles.empty}>Nenhuma exclusão registrada.</Text>
            )}
          </View>
          {estimate.exclusions.slice(1).map((item, index) => (
            <View key={`exclusion-${index + 1}`} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section} minPresenceAhead={70}>
          <Text style={styles.sectionTitle}>Riscos</Text>
          {estimate.risks.length > 0 ? (
            estimate.risks.map((risk, index) => (
              <View key={`risk-${index}`} style={styles.riskCard} wrap={false}>
                <View style={styles.riskTitle}>
                  <Text style={{ ...styles.td, ...styles.bold, flex: 1, paddingRight: 8 }}>{risk.description}</Text>
                  <Text style={styles.riskImpact}>Impacto {COMPLEXITY_LABEL[risk.impact]?.toLowerCase()}</Text>
                </View>
                {risk.mitigation ? (
                  <Text style={styles.tdMuted}>Mitigação: {risk.mitigation}</Text>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={styles.empty}>Nenhum risco registrado.</Text>
          )}
        </View>

        <View style={styles.section} minPresenceAhead={70}>
          <Text style={styles.sectionTitle}>Fontes consultadas</Text>
          {estimate.sources.length > 0 ? (
            estimate.sources.map((source, index) => (
              <View key={`source-${index}`} style={styles.sourceCard} wrap={false}>
                <Text style={styles.sourceTitle}>{source.title}</Text>
                <Text style={styles.sourceExcerpt}>{source.excerpt}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>Nenhuma fonte da base de conhecimento foi citada para esta estimativa.</Text>
          )}
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            Estimativa não vinculante, baseada nas premissas acima; não constitui proposta comercial. Valores calculados
            por motor determinístico a partir do rate card da organização.
          </Text>
          <Text
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

export async function renderEstimatePdf(data: EstimatePdfData): Promise<Buffer> {
  return renderToBuffer(<EstimateDocument data={data} />);
}
