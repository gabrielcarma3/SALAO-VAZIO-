import { expect, test } from "@playwright/test";

// O PO cria uma nova versão do prompt do kit, testa, ativa e consegue voltar à anterior.
test("admin: nova versão de prompt exige teste antes de ativar", async ({ page }) => {
  await page.goto("/admin");
  await page.getByPlaceholder("Código de acesso").fill(process.env.ADMIN_PASSCODE ?? "demo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Painel do dono do produto")).toBeVisible();
  await page.goto("/admin?tab=prompts&key=kit_copy");
  await expect(page.getByText("Textos do kit de salão").first()).toBeVisible();

  await page.getByRole("button", { name: "Criar nova versão a partir desta" }).click();
  const system = page.locator("textarea").first();
  await system.fill((await system.inputValue()) + "\n6. Use um tom jovem e descontraído.");
  await page.getByPlaceholder("Ex.: tom mais jovem").fill("Tom mais jovem (teste E2E)");
  await page.getByRole("button", { name: "Salvar como nova versão" }).click();
  await expect(page.getByText(/criada. Agora teste antes de ativar/)).toBeVisible();

  const activate = page.getByRole("button", { name: /^Ativar v\d+/ });
  await expect(activate).toBeDisabled();
  await page.getByRole("button", { name: "Testar" }).click();
  await expect(page.getByText("Teste aprovado")).toBeVisible({ timeout: 60_000 });
  await expect(activate).toBeEnabled();
  await activate.click();
  await expect(page.getByText(/ativa. Leva até 5 segundos/)).toBeVisible();

  await page.getByRole("button", { name: /Voltar para v\d+/ }).click();
  await expect(page.getByText(/ativa. Leva até 5 segundos/)).toBeVisible();

  await page.goto("/admin?tab=log");
  await expect(page.getByText("Chamadas (30 dias)")).toBeVisible();
  await page.goto("/admin?tab=travas");
  await expect(page.getByText("Margem mínima por resgate")).toBeVisible();
});
