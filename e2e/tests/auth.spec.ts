import { expect, test } from "@playwright/test";

for (const area of ["/admin", "/treinador"]) {
	test(`${area} sends signed-out visitors to the login page`, async ({ page }) => {
		await page.goto(area);
		await expect(page).toHaveURL(/\/login$/);
		await expect(page.getByRole("heading", { name: "Iniciar sessão" })).toBeVisible();
		await expect(page.getByLabel("Email")).toBeVisible();
		await expect(page.getByLabel("Palavra-passe")).toBeVisible();
	});
}
