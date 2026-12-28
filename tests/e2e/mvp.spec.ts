import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";

function password() {
  return `E${randomBytes(8).toString("base64url")}9a`;
}

async function register(page: import("@playwright/test").Page, role: "OWNER" | "WORKSHOP", email: string, pass: string, name: string) {
  await page.goto("/registro");
  if (role === "WORKSHOP") await page.getByRole("button", { name: "Taller" }).click();
  await page.getByTestId("register-name").fill(name);
  if (role === "WORKSHOP") await page.getByLabel("Nombre del comercio").fill(name);
  await page.getByTestId("register-email").fill(email);
  await page.getByTestId("register-password").fill(pass);
  await page.getByTestId("register-consent").check();
  await page.getByTestId("register-submit").click();
  await page.waitForURL(role === "WORKSHOP" ? "**/taller" : "**/dueno");
}

test("flujo mostrador: QR, dos talleres, privacidad, revocación y alta express", async ({ browser }) => {
  const stamp = Date.now();
  const ownerEmail = `e2e-owner-${stamp}@test.fichavehicular.local`;
  const tallerAEmail = `e2e-a-${stamp}@test.fichavehicular.local`;
  const tallerBEmail = `e2e-b-${stamp}@test.fichavehicular.local`;
  const claimEmail = `e2e-claim-${stamp}@test.fichavehicular.local`;
  const ownerPass = password();
  const tallerAPass = password();
  const tallerBPass = password();
  const claimPass = password();
  const plate = `AB${String(stamp).slice(-3)}CD`;
  const expressPlate = `AC${String(stamp).slice(-3)}EF`;
  const secretPrice = "777001";
  const secretInvoice = "INV-A-E2E-1";

  const ownerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const tallerACtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const tallerBCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const claimCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const owner = await ownerCtx.newPage();
  const tallerA = await tallerACtx.newPage();
  const tallerB = await tallerBCtx.newPage();
  const claimer = await claimCtx.newPage();

  await register(owner, "OWNER", ownerEmail, ownerPass, "Dueña E2E");
  await owner.goto("/dueno/vehiculos/nuevo");
  await owner.getByTestId("vehicle-plate").fill(plate);
  await owner.getByRole("button", { name: "Camioneta" }).click();
  await owner.getByTestId("vehicle-save").click();
  await owner.waitForURL(/\/dueno\/vehiculos\/[0-9a-f-]{36}$/);
  const vehicleUrl = owner.url();

  await owner.getByTestId("show-qr").click();
  await expect(owner.getByTestId("qr-svg")).toBeVisible();
  const token = (await owner.getByTestId("qr-token").textContent())?.trim();
  expect(token).toBeTruthy();

  await register(tallerA, "WORKSHOP", tallerAEmail, tallerAPass, "Lubricentro E2E");
  await tallerA.goto("/taller/escanear");
  await tallerA.getByTestId("qr-token-input").fill(token!);
  await tallerA.getByTestId("qr-submit").click();
  await tallerA.waitForURL("**/taller/vehiculo/**");
  await tallerA.getByTestId("load-service").click();
  await tallerA.getByTestId("service-km").fill("82000");
  await tallerA.getByRole("button", { name: "Cambio de aceite" }).click();
  await tallerA.getByTestId("service-amount").fill(secretPrice);
  await tallerA.getByTestId("service-invoice").fill(secretInvoice);
  await tallerA.getByTestId("service-save").click();
  await tallerA.waitForURL(/\/taller\/vehiculo\/[^/]+$/);

  await register(tallerB, "WORKSHOP", tallerBEmail, tallerBPass, "Gomería E2E");
  await tallerB.goto("/taller/buscar");
  await tallerB.getByTestId("search-plate").fill(plate);
  await tallerB.getByTestId("search-submit").click();
  await tallerB.waitForURL("**/taller/espera/**");

  await owner.goto("/dueno/avisos");
  const otp = (await owner.getByTestId("owner-otp").first().textContent())?.trim();
  expect(otp).toMatch(/^\d{6}$/);
  await tallerB.getByTestId("otp-input").fill(otp!);
  await tallerB.getByTestId("otp-submit").click();
  await tallerB.waitForURL(/\/taller\/vehiculo\/[^/]+$/);
  const historyJson = await tallerB.evaluate(async () => {
    const id = location.pathname.split("/").pop();
    const response = await fetch(`/api/vehicles/${id}`);
    return response.json();
  });
  await expect(tallerB.getByTestId("workshop-history")).toContainText("Cambio de aceite");
  await expect(tallerB.locator("body")).not.toContainText(secretPrice);
  await expect(tallerB.locator("body")).not.toContainText(secretInvoice);
  await expect(tallerB.locator("body")).not.toContainText(ownerEmail);
  if (historyJson) {
    const raw = JSON.stringify(historyJson);
    expect(raw).not.toContain(secretPrice);
    expect(raw).not.toContain(secretInvoice);
    expect(raw).not.toContain(ownerEmail);
  }

  await owner.goto(vehicleUrl);
  await owner.locator("div").filter({ hasText: "Gomería E2E tiene acceso" }).getByTestId("revoke-grant").click();
  await tallerB.reload();
  await expect(tallerB.getByText("El acceso venció o fue revocado")).toBeVisible();

  await tallerA.goto("/taller/alta-express");
  await tallerA.getByTestId("express-plate").fill(expressPlate);
  await tallerA.getByTestId("express-email").fill(claimEmail);
  await tallerA.getByTestId("express-km").fill("15000");
  await tallerA.getByTestId("express-submit").click();
  const claimUrl = await tallerA.getByTestId("express-claim-url").getAttribute("href");
  expect(claimUrl).toBeTruthy();

  await register(claimer, "OWNER", claimEmail, claimPass, "Dueño Express");
  await claimer.goto(claimUrl!);
  await claimer.getByTestId("claim-submit").click();
  await claimer.waitForURL(/\/dueno\/vehiculos\/[0-9a-f-]{36}$/);
  await expect(claimer.getByText("Verificado por taller")).toBeVisible();

  await ownerCtx.close();
  await tallerACtx.close();
  await tallerBCtx.close();
  await claimCtx.close();
});
