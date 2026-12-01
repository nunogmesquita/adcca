import { expect, test } from "@playwright/test";

for (const area of ["/admin", "/treinador"]) {
	test(`${area} sends signed-out visitors to the login page`, async ({ page }) => {
		await page.goto(area);
		// The login page remembers where the visitor was going (?voltar=), to send them back after signing in.
		await expect(page).toHaveURL(new RegExp(`/login\\?voltar=${encodeURIComponent(area)}$`));
		await expect(page.getByRole("heading", { name: "Iniciar sessão" })).toBeVisible();
		await expect(page.getByLabel("Email")).toBeVisible();
		await expect(page.getByLabel("Palavra-passe")).toBeVisible();
	});
}

test("/encarregado sends signed-out parents to the code sign-in", async ({ page }) => {
	await page.goto("/encarregado");
	await expect(page).toHaveURL(/\/login\?perfil=encarregado$/);
	await expect(page.getByRole("radio", { name: /Encarregado de educação/ })).toBeChecked();
	await expect(page.getByLabel("Palavra-passe")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Enviar código" })).toBeVisible();
});
