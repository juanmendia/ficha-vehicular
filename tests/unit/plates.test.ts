import { describe, expect, it } from "vitest";
import { formatPlate, normalizePlate } from "../../src/lib/plates";

describe("normalizePlate", () => {
  it("acepta los cuatro formatos argentinos", () => {
    expect(normalizePlate("abc 123")).toBe("ABC123");
    expect(normalizePlate("ab 123 cd")).toBe("AB123CD");
    expect(normalizePlate("123 abc")).toBe("123ABC");
    expect(normalizePlate("a123bcd")).toBe("A123BCD");
  });

  it("rechaza patentes inválidas", () => {
    expect(normalizePlate("XX")).toBeNull();
    expect(normalizePlate("1234ABC")).toBeNull();
  });

  it("formatea para lectura", () => {
    expect(formatPlate("AB123CD")).toBe("AB 123 CD");
    expect(formatPlate("ABC123")).toBe("ABC 123");
  });
});
