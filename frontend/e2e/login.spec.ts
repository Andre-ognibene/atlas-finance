import { expect, test } from "@playwright/test";

test("Login funciona sem esperar o preparo do banco e rejeita senha incorreta", async ({
  page,
  baseURL,
}) => {
  const user = {
    email: "login" + Date.now() + "@example.com",
    password: "senha-segura-2026",
    full_name: "Pessoa Teste",
  };
  const created = await page.request.post("/api/auth/register", {
    data: user,
    headers: { Origin: baseURL! },
  });
  expect(created.ok()).toBeTruthy();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let preparations = 0;
  await page.route("**/api/auth/prepare", async (route) => {
    preparations++;
    expect(route.request().postData()).toBeNull();
    await pending;
    await route.fulfill({ status: 204 });
  });
  try {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("E-mail").fill(user.email);
    await page.locator("#password").fill("invalida");
    const enter = page.getByRole("button", { name: "Entrar" });
    await enter.click();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "inválidos",
    );
    await page.locator("#password").fill(user.password);
    await enter.click();
    await expect(page.getByText("Primeiros passos")).toBeVisible();
    expect(preparations).toBe(1);
  } finally {
    release();
  }
});
