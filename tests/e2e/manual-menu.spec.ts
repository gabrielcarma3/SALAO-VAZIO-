import { expect, test } from "@playwright/test";

// Se a foto não puder ser lida, o dono não fica travado: digita os itens à mão.
test("foto ilegível: dono digita o cardápio à mão e segue", async ({ page }) => {
  await page.goto("/comecar");
  await page.getByLabel("Nome do restaurante").fill("Teste Foto Ruim");
  await page.getByLabel("Bairro").fill("Centro");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("horas vazias por semana")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.locator('input[type="file"]').setInputFiles({ name: "cardapio.jpg", mimeType: "image/jpeg", buffer: Buffer.from("isto não é uma imagem") });
  await expect(page.getByText("Não consegui abrir esta imagem")).toBeVisible();
  await page.getByRole("button", { name: "Digitar os itens à mão" }).click();
  await expect(page.getByRole("button", { name: "Adicionar item" })).toBeVisible();
  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByRole("button", { name: "Confirmar cardápio" }).click();
  await expect(page.getByText("Por que essa oferta")).toBeVisible();
});

// O PO apaga um restaurante de teste pelo admin; a demo não aparece na lista.
test("admin apaga restaurante criado ao vivo", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  const name = `Apagar Depois ${Date.now()}`;
  await owner.goto("/comecar");
  await owner.getByLabel("Nome do restaurante").fill(name);
  await owner.getByLabel("Bairro").fill("Centro");
  await owner.getByRole("button", { name: "Continuar" }).click();
  await expect(owner.getByText("horas vazias por semana")).toBeVisible();

  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin");
  await page.getByPlaceholder("Código de acesso").fill(process.env.ADMIN_PASSCODE ?? "demo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Painel do dono do produto")).toBeVisible();
  await page.goto("/admin?tab=demo");
  const row = page.locator("li", { hasText: name });
  await expect(row).toBeVisible();
  await expect(page.locator("li", { hasText: /^Cantina da Márcia/ }).getByRole("button", { name: "Apagar" })).toHaveCount(0);
  page.on("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Apagar" }).click();
  await expect(page.locator("li", { hasText: name })).toHaveCount(0); // some da lista na hora
  await page.reload();
  await expect(page.locator("li", { hasText: name })).toHaveCount(0);
});
