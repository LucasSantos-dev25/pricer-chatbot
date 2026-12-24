import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
  vector,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import type { Complexity, EstimateResult, PricingConfig, Role } from "../engine/types";

// ---------------------------------------------------------------------------
// Tipos de domínio persistidos em JSONB
// ---------------------------------------------------------------------------

export type EstimateStatus = "clarifying" | "generating" | "review" | "final";
export type MembershipRole = "owner" | "member";
export type KnowledgeKind = "case" | "proposal" | "guide" | "other";
export type KnowledgeSourceType = "seed" | "upload" | "text";

export interface StoredDeliverable {
  id: string;
  name: string;
  description: string;
  complexity: Complexity;
  hoursByRole: Record<string, number>;
}

export interface StoredRisk {
  description: string;
  impact: Complexity;
  mitigation: string;
}

export interface StoredSource {
  documentId: string | null;
  chunkId: string | null;
  title: string;
  excerpt: string;
}

export interface ClarificationAnswer {
  questionId: string;
  question: string;
  answer: string;
  why?: string;
  defaultAnswer?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

export interface EstimateSnapshot {
  config: PricingConfig;
  roles: Role[];
}

// ---------------------------------------------------------------------------
// Better Auth (email/senha) — tabelas gerenciadas pela lib
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// ---------------------------------------------------------------------------
// Domínio
// ---------------------------------------------------------------------------

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  currency: text("currency").default("BRL").notNull(),
  brandColor: text("brand_color").default("#4F46E5").notNull(),
  overheadBp: integer("overhead_bp").default(1_500).notNull(),
  taxBp: integer("tax_bp").default(1_000).notNull(),
  marginBp: integer("margin_bp").default(2_000).notNull(),
  contingencyBp: integer("contingency_bp").default(1_000).notNull(),
  sprintWeeks: integer("sprint_weeks").default(2).notNull(),
  hoursPerWeekPerPerson: integer("hours_per_week_per_person").default(32).notNull(),
  isDemo: boolean("is_demo").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const memberships = pgTable(
  "memberships",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: text("role").$type<MembershipRole>().default("owner").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.orgId] }),
    index("memberships_org_idx").on(table.orgId),
  ],
);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    costPerHourCents: integer("cost_per_hour_cents").notNull(),
    /** Pessoas alocadas por padrão nesse papel (sugestão inicial de time). */
    defaultPeople: real("default_people").default(1).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("roles_org_idx").on(table.orgId)],
);

export const deliverableTemplates = pgTable(
  "deliverable_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    /** Horas-base por id de papel. */
    defaultHours: jsonb("default_hours").$type<Record<string, number>>().default({}).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("deliverable_templates_org_idx").on(table.orgId)],
);

export const knowledgeDocuments = pgTable(
  "knowledge_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind").$type<KnowledgeKind>().default("other").notNull(),
    sourceType: text("source_type").$type<KnowledgeSourceType>().default("text").notNull(),
    mime: text("mime"),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("knowledge_documents_org_idx").on(table.orgId)],
);

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => knowledgeDocuments.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    /** Embedding de 768 dimensões (configurável junto com EMBEDDING_DIM). */
    embedding: vector("embedding", { dimensions: 768 }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("knowledge_chunks_org_idx").on(table.orgId),
    index("knowledge_chunks_document_idx").on(table.documentId),
  ],
);

export const estimates = pgTable(
  "estimates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    clientName: text("client_name"),
    summary: text("summary"),
    status: text("status").$type<EstimateStatus>().default("clarifying").notNull(),
    brief: text("brief").notNull(),
    answers: jsonb("answers").$type<ClarificationAnswer[]>().default([]).notNull(),
    messages: jsonb("messages").$type<ChatMessage[]>().default([]).notNull(),
    team: jsonb("team").$type<Array<{ roleId: string; people: number }>>().default([]).notNull(),
    deliverables: jsonb("deliverables").$type<StoredDeliverable[]>().default([]).notNull(),
    assumptions: jsonb("assumptions").$type<string[]>().default([]).notNull(),
    exclusions: jsonb("exclusions").$type<string[]>().default([]).notNull(),
    risks: jsonb("risks").$type<StoredRisk[]>().default([]).notNull(),
    sources: jsonb("sources").$type<StoredSource[]>().default([]).notNull(),
    snapshot: jsonb("snapshot").$type<EstimateSnapshot>(),
    totals: jsonb("totals").$type<EstimateResult>(),
    parentId: uuid("parent_id").references((): AnyPgColumn => estimates.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
  },
  (table) => [index("estimates_org_created_idx").on(table.orgId, table.createdAt)],
);

export type EstimateRow = typeof estimates.$inferSelect;
