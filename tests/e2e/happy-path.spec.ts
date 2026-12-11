import { expect, test } from "@playwright/test";

// Caminho feliz completo, com a IA em modo simulado (AI_MOCK=1) para ser determinístico.
test("dono ativa o salão, cliente resgata e o painel conta", async ({ browser }) => {
  const owner = await browser.newContext();
  const page = await owner.newPage();

  // 1. Sua casa
  await page.goto("/comecar");
  await page.getByLabel("Nome do restaurante").fill("Teste E2E Bistrô");
  await page.getByLabel("Bairro").fill("Cambuí");
  await page.getByRole("button", { name: "Continuar" }).click();

  // 2. Horários vazios (usa a sugestão)
  await expect(page.getByText("horas vazias por semana")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  // 3. Cardápio de exemplo
  await page.getByRole("button", { name: /Cardápio de exemplo: Cantina/ }).click();
  await expect(page.getByText(/itens encontrados/)).toBeVisible();
  await page.getByRole("button", { name: "Confirmar cardápio" }).click();

  // 4. Oferta
  await expect(page.getByText("Por que essa oferta")).toBeVisible();
  await page.getByRole("button", { name: "Aprovar oferta" }).click();

  // 5. Kit
  await expect(page.getByText("Seu salão foi ativado em")).toBeVisible();
  await page.getByRole("link", { name: /Abrir meu painel/ }).click();
  await expect(page.getByText("Acontecendo agora")).toBeVisible();

  // QR do display de mesa
  await page.getByRole("navigation", { name: "Seções do painel" }).getByRole("link", { name: "Kit e QR", exact: true }).click();
  const href = await page.getByRole("link", { name: "Abrir como cliente" }).getAttribute("href");
  expect(href).toMatch(/\/r\/[A-Z0-9]{8}$/);
  const qrPath = new URL(href!).pathname;

  // Cliente em outro navegador (outro cookie)
  const customer = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const phone = await customer.newPage();
  await phone.goto(qrPath);
  await expect(phone.getByRole("heading", { level: 1 })).toBeVisible();
  const activate = phone.getByRole("button", { name: "Ativar oferta" });
  if (await activate.isVisible()) {
    await activate.click();
    await phone.getByPlaceholder("Ex.: Lucas").fill("Lucas");
    await phone.getByRole("button", { name: "Gerar meu código" }).click();
    await expect(phone.getByText("Seu código")).toBeVisible();
    const code = (await phone.locator("p.font-mono").innerText()).trim();
    expect(code).toMatch(/^[A-Z0-9]{6}$/);

    // Caixa valida
    await page.getByRole("navigation", { name: "Seções do painel" }).getByRole("link", { name: "Caixa", exact: true }).click();
    await page.getByLabel("Código do cliente").fill(code);
    await page.getByRole("button", { name: "Validar" }).click();
    await expect(page.getByText("Código válido ✅")).toBeVisible();

    // Celular do cliente atualiza sozinho
    await expect(phone.getByText("Oferta resgatada!")).toBeVisible({ timeout: 15_000 });

    // Painel mostra o resgate
    await page.getByRole("navigation", { name: "Seções do painel" }).getByRole("link", { name: "Visão geral", exact: true }).click();
    await expect(page.getByText("Resgate validado no caixa")).toBeVisible({ timeout: 15_000 });
  } else {
    // fora do horário da oferta (restaurante não-demo): a página explica quando volta
    await expect(phone.getByText(/para ativar esta oferta/)).toBeVisible();
  }
});

test("demo da Dona Márcia aceita ativação a qualquer hora", async ({ browser }) => {
  const owner = await browser.newContext();
  const page = await owner.newPage();
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "Cantina da Márcia" })).toBeVisible();
  await page.getByRole("navigation", { name: "Seções do painel" }).getByRole("link", { name: "Kit e QR", exact: true }).click();
  const href = await page.getByRole("link", { name: "Abrir como cliente" }).getAttribute("href");
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(new URL(href!).pathname);
  await phone.getByRole("button", { name: "Ativar oferta" }).click();
  await phone.getByRole("button", { name: "Gerar meu código" }).click();
  await expect(phone.getByText("Seu código")).toBeVisible();
  const code = (await phone.locator("p.font-mono").innerText()).trim();
  const nav = page.getByRole("navigation", { name: "Seções do painel" });
  await nav.getByRole("link", { name: "Visão geral", exact: true }).click();
  await expect(page.getByText(/ativou a oferta/).first()).toBeVisible({ timeout: 15_000 });

  await nav.getByRole("link", { name: "Caixa", exact: true }).click();
  await page.getByLabel("Código do cliente").fill(code);
  await page.getByLabel("Valor da conta (opcional)").fill("96,50");
  await page.getByRole("button", { name: "Validar" }).click();
  await expect(page.getByText("Código válido ✅")).toBeVisible();
  await expect(phone.getByText("Oferta resgatada!")).toBeVisible({ timeout: 15_000 });

  // mesmo código de novo: já utilizado
  await page.getByLabel("Código do cliente").fill(code);
  await page.getByRole("button", { name: "Validar" }).click();
  await expect(page.getByText("Já utilizado")).toBeVisible();
});
