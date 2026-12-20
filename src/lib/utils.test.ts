import { describe, expect, it } from "vitest";
import {
  cn,
  formatBpInput,
  formatCentsInput,
  initials,
  parseBRLToCents,
  parsePercentToBp,
} from "./utils";

describe("cn", () => {
  it("resolve conflitos de classes do Tailwind mantendo a última", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("ignora valores falsy", () => {
    expect(cn("text-sm", false && "hidden", undefined, null)).toBe("text-sm");
  });
});

describe("parseBRLToCents", () => {
  it("aceita formato brasileiro com milhar e decimal", () => {
    expect(parseBRLToCents("1.234,56")).toBe(123456);
  });

  it("aceita formato com ponto decimal", () => {
    expect(parseBRLToCents("1234.56")).toBe(123456);
  });

  it("aceita valor inteiro e ignora símbolos", () => {
    expect(parseBRLToCents("R$ 80")).toBe(8000);
  });

  it("retorna null para entrada vazia ou negativa", () => {
    expect(parseBRLToCents("")).toBeNull();
    expect(parseBRLToCents("-10")).toBeNull();
    expect(parseBRLToCents("abc")).toBeNull();
  });
});

describe("formatCentsInput", () => {
  it("formata centavos no padrão pt-BR", () => {
    expect(formatCentsInput(123456)).toBe("1.234,56");
  });
});

describe("percentuais em basis points", () => {
  it("converte percentual digitado para basis points", () => {
    expect(parsePercentToBp("15,5")).toBe(1550);
  });

  it("formata basis points de volta para percentual", () => {
    expect(formatBpInput(1550)).toBe("15,5");
    expect(formatBpInput(2000)).toBe("20");
  });
});

describe("initials", () => {
  it("usa as iniciais das duas primeiras palavras relevantes", () => {
    expect(initials("Aurora Software Studio")).toBe("AS");
  });

  it("cai para as primeiras letras quando há uma palavra só", () => {
    expect(initials("Aurora")).toBe("A");
  });
});
