import { test, expect } from "@playwright/test";
test("Cadastro, conta, lançamento, edição, exportação e saída", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  if (process.env.SNAP) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "../../login.png" });
  }
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome completo").fill("Ana Teste");
  await page.getByLabel("E-mail").fill("ana" + Date.now() + "@example.com");
  await page.locator("#password").fill("uma-senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Primeiros passos")).toBeVisible({
    timeout: 10000,
  });
  await page.goto("/accounts");
  await page.getByLabel("Nome da conta").fill("Principal");
  await page.getByLabel("Saldo inicial").fill("500,00");
  await page.getByText("Adicionar", { exact: true }).click();
  await expect(
    page.getByText("Principal", { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/transactions");
  await page.getByLabel("Valor", { exact: true }).fill("35,70");
  await page.getByLabel("Descrição").fill("Mercado");
  await page.getByText("Registrar", { exact: true }).click();
  await expect(page.getByText("Mercado")).toBeVisible();
  await page.getByRole("button", { name: "Editar transação" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Valor").fill("45,70");
  await modal.getByText("Salvar").click();
  await expect(page.getByText(/45,70/).first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText(/Exportar página/).click();
  expect((await download).suggestedFilename()).toMatch(/csv$/);
  await page.goto("/dashboard");
  await expect(page.getByText(/454,30/).first()).toBeVisible();
  if (process.env.SNAP)
    await page.screenshot({ path: "../../dashboard.png", fullPage: true });
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/login/);
});
test("Celular e sessão inválida", async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: "atlas_access_token", value: "invalid", url: baseURL! },
  ]);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/transactions");
  await expect(page).toHaveURL(/login/);
  expect(
    (await context.cookies()).some((c) => c.name === "atlas_access_token"),
  ).toBe(false);
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("Histórico paginado e evolução mensal", async ({ page, baseURL }) => {
  const data = {
    email: "demo" + Date.now() + "@example.com",
    password: "senha-do-teste-2026",
    full_name: "Ana Demo",
  };
  async function post(path: string, payload: object) {
    const res = await page.request.post("/api/" + path, {
      data: payload,
      headers: { Origin: baseURL! },
    });
    expect(res.ok(), path).toBeTruthy();
    if (path.startsWith("backend")) return res.json();
  }
  await post("auth/register", data);
  await post("auth/login", data);
  const account = await post("backend/accounts", {
    name: "Conta corrente",
    account_type: "checking",
    initial_balance: "2550.00",
  });
  const names = ["Salário", "Moradia", "Alimentação", "Transporte", "Lazer"];
  for (const [i, name] of names.entries()) {
    const type = i === 0 ? "income" : "expense";
    const cat = await post("backend/categories", { name, kind: type });
    for (let m = 1; m <= 6; m++) {
      await post("backend/transactions", {
        account_id: account.id,
        category_id: cat.id,
        type,
        occurred_on: "2026-0" + m + "-1" + i,
        description: ["Salário", "Aluguel", "Mercado", "Combustível", "Cinema"][
          i
        ],
        amount: String(
          [5200, 1850, 760, 350, 180][i] +
            ((m * 43 * (i + 3)) % (i ? 200 : 1200)),
        ),
      });
    }
  }
  await page.goto("/dashboard?date_from=2026-01-01&date_to=2026-06-30");
  await expect(page.getByText("Evolução mensal")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (process.env.SNAP)
    await page.screenshot({ path: "../../overview.png", fullPage: true });
  await page.goto("/reports?month=2026-06&months=6");
  await expect(page.getByText("24 lançamentos")).toBeVisible();
  await expect(page.getByText("Assistente Atlas")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (process.env.SNAP) {
    await page.screenshot({ path: "../../reports.png", fullPage: true });
    await page.pdf({
      path: "../../reports.pdf",
      format: "A4",
      margin: { top: "15mm", bottom: "15mm", left: "15mm", right: "15mm" },
    });
  }
  await page.getByLabel("Redução em porcentagem").fill("10");
  await expect(page.getByText(/1.171,20/)).toBeVisible();
  await page.getByRole("button", { name: "Linhas" }).click();
  await expect(page.locator(".dot.expense")).toHaveCount(6);
  await page.getByRole("button", { name: "Tabela" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV" }).click();
  expect((await csv).suggestedFilename()).toContain("2026-01-01_2026-06-30");
  await page.locator(".category-row").filter({ hasText: "Moradia" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await expect(page.getByText("Aluguel", { exact: true })).toHaveCount(6);
  await page.goto("/reports?month=2026-06&months=6");
  await page.getByRole("button", { name: "1 mês", exact: true }).click();
  await expect(page.getByText("4 lançamentos", { exact: true })).toBeVisible();
  await expect(page.getByText("Evolução semanal")).toBeVisible();
  if(process.env.SNAP) await page.pdf({path:"../../mensal.pdf",format:"A4",margin:{top:"15mm",bottom:"15mm",left:"15mm",right:"15mm"}});
  await page.locator(".bar.expense").nth(1).click();
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await expect(page).toHaveURL(/date_from=2026-06-08&date_to=2026-06-14/);
  await page.goto("/transactions");
  await expect(page.locator("tbody tr")).toHaveCount(20);
  await page.getByText("Próxima", { exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  for (const route of [
    "transactions",
    "dashboard",
    "categories",
    "accounts",
    "reports?month=2026-06&months=6",
  ]) {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/" + route);
    await page.waitForSelector("main h1");
    await page.waitForLoadState("networkidle");
    expect(
      await page.evaluate(() => document.body.scrollWidth),
      route,
    ).toBeLessThanOrEqual(360);
  }
});
