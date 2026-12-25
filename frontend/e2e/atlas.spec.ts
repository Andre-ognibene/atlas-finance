import { test, expect } from "@playwright/test";

test("Atlas salva a conversa, retoma em outra sessão e permite apagar", async ({
  page,
  browser,
  baseURL,
}) => {
  const user = {
    email: "atlas" + Date.now() + "@example.com",
    password: "senha-de-teste-2026",
    full_name: "André Teste",
  };
  const headers = { Origin: baseURL! };
  async function post(path: string, data: object) {
    const res = await page.request.post("/api/" + path, { data, headers });
    expect(res.ok(), path).toBeTruthy();
    if (path.startsWith("backend")) return res.json();
  }
  await post("auth/register", user);
  await post("auth/login", user);
  const account = await post("backend/accounts", {
    name: "Carteira",
    account_type: "checking",
    initial_balance: "500.00",
  });
  const cat = await post("backend/categories", {
    name: "Alimentação",
    kind: "expense",
  });
  await post("backend/transactions", {
    account_id: account.id,
    type: "expense",
    category_id: cat.id,
    amount: "42.90",
    occurred_on: "2025-06-10",
    description: "Mercado",
  });
  await page.goto("/atlas?month=2025-06");
  await expect(page.getByText("Olá, André.")).toBeVisible();
  if (process.env.SNAP) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "../../atlas-home.png", fullPage: true });
  }
  await page.getByRole("button", { name: /Quanto eu gastei/ }).click();
  await expect(page.getByRole("log")).toContainText("42,90");
  await page.reload();
  await expect(page.getByRole("log")).toContainText("42,90");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/login/);
  const next = await browser.newContext({
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  });
  try {
    const other = await next.newPage();
    const login = await other.request.post("/api/auth/login", {
      headers,
      data: user,
    });
    expect(login.ok()).toBeTruthy();
    const errors: string[] = [];
    other.on("pageerror", (error) => errors.push(error.message));
    await other.goto("/atlas");
    await expect(other.locator("time").first()).toHaveText(/\d{2}:\d{2}/);
    expect(errors).toEqual([]);
    await expect(other.getByRole("log")).toContainText("42,90");
    await expect(other.getByLabel("Mês da conversa")).toHaveValue("2025-06");
    const field = other.getByLabel("Mensagem para Atlas");
    await field.fill("E se eu reduzir 10%?");
    await field.press("Enter");
    await expect(other.getByRole("log")).toContainText("4,29");
    await expect(
      other.getByRole("link", { name: "Ver lançamentos" }).last(),
    ).toHaveAttribute("href", /date_from=2025-06-01/);
    if (process.env.SNAP)
      await other.screenshot({ path: "../../atlas-chat.png", fullPage: true });
    await other.setViewportSize({ width: 360, height: 780 });
    await expect(other.getByText(/4,29/)).toBeInViewport();
    expect(
      await other.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(360);
    if (process.env.SNAP)
      await other.screenshot({
        path: "../../atlas-mobile.png",
        fullPage: true,
      });
    const trash = other.getByRole("button", { name: "Apagar histórico" });
    await trash.click();
    await other.getByRole("button", { name: "Cancelar" }).click();
    await expect(other.getByRole("log")).toContainText("4,29");
    await trash.click();
    await other.getByRole("button", { name: "Apagar conversa" }).click();
    await expect(other.getByText("Olá, André.")).toBeVisible();
    await other.reload();
    await expect(other.getByText("Olá, André.")).toBeVisible();
    await other.getByRole("button", { name: /Quanto eu gastei/ }).click();
    await expect(other.getByRole("log")).not.toContainText("E se eu reduzir");
  } finally {
    await next.close();
  }
});
