import { describe, expect, it } from "vitest";
import { chunkText, estimateTokens, splitMarkdownSections } from "./chunk";

const SAMPLE = `# Case: Portal do Associado

## Escopo
Portal web responsivo para associados com login, segunda via de boletos e histórico de atendimentos. Integração com sistema legado de cobrança.

## Premissas
- Sistema legado expõe API REST.
- Identidade visual fornecida pelo cliente.

## Lições aprendidas
- Documentação incompleta da API gerou 25% mais horas.
- Validação semanal com o cliente manteve o escopo sob controle.`;

describe("splitMarkdownSections", () => {
  it("quebra o markdown por cabeçalhos mantendo o título da seção", () => {
    const sections = splitMarkdownSections(SAMPLE);
    expect(sections.map((section) => section.title)).toEqual(["Escopo", "Premissas", "Lições aprendidas"]);
    expect(sections[1].body).toContain("API REST");
  });

  it("trata conteúdo sem cabeçalhos como uma única seção", () => {
    const sections = splitMarkdownSections("Texto simples sem heading algum.");
    expect(sections).toEqual([{ title: null, body: "Texto simples sem heading algum." }]);
  });
});

describe("chunkText", () => {
  it("gera um chunk por seção curta com prefixo do título", () => {
    const chunks = chunkText(SAMPLE);
    expect(chunks.length).toBe(3);
    expect(chunks[0].content.startsWith("Escopo\n")).toBe(true);
    expect(chunks.map((chunk) => chunk.index)).toEqual([0, 1, 2]);
  });

  it("divide seções longas respeitando maxChars aproximado e mantém sobreposição", () => {
    const paragraph = (index: number) =>
      `Parágrafo ${index}: ${"o time validou o escopo semanalmente com o cliente e registrou as decisões. ".repeat(6)}`;
    const longDoc = `## Histórico\n\n${Array.from({ length: 12 }, (_, index) => paragraph(index)).join("\n\n")}`;
    const chunks = chunkText(longDoc, { maxChars: 1_200, overlapChars: 150 });

    expect(chunks.length).toBeGreaterThan(3);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(1_400);
      expect(chunk.section).toBe("Histórico");
    }
    // Há conteúdo compartilhado entre chunks consecutivos (sobreposição).
    const overlap = chunks.slice(1).some((chunk, index) => {
      const previousTail = chunks[index].content.slice(-80);
      return chunk.content.includes(previousTail.slice(0, 40));
    });
    expect(overlap).toBe(true);
  });

  it("divide parágrafo gigante sem estourar o limite", () => {
    const huge = `## Notas\n\n${"palavra ".repeat(3_000)}`;
    const chunks = chunkText(huge, { maxChars: 1_000, overlapChars: 100 });
    expect(chunks.length).toBeGreaterThan(5);
    expect(Math.max(...chunks.map((chunk) => chunk.content.length))).toBeLessThanOrEqual(1_050);
  });

  it("retorna lista vazia para conteúdo vazio", () => {
    expect(chunkText("   ")).toEqual([]);
  });

  it("estimateTokens aproxima 4 caracteres por token", () => {
    expect(estimateTokens("12345678")).toBe(2);
  });
});
