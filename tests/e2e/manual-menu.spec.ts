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
