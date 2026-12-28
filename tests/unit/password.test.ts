import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/lib/password";

describe("password hashing", () => {
  it("usa scrypt con salt por usuario y timingSafeEqual", async () => {
    const password = `pw-${Date.now()}-${Math.random()}`;
    const hash = await hashPassword(password);
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword("otra-clave", hash)).toBe(false);
    const second = await hashPassword(password);
    expect(second).not.toBe(hash);
  });
});
