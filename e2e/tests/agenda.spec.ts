import { expect, test } from "@playwright/test";

// The local seed puts fictional games around the current week: results last weekend, games this
// weekend (one postponed, one without a time) and one the week after.

test("the home page shows the next game and last weekend's results", async ({ page }) => {
	await page.goto("/");
	const agenda = page.getByRole("region", { name: "Agenda" });
	await expect(agenda.getByRole("article", { name: "Próximo jogo" })).toBeVisible();
	await agenda.getByRole("tab", { name: /Resultados/ }).click();
	await expect(agenda.getByText("CF Lamaçães")).toBeVisible();
	await expect(agenda.getByText("Vitória").first()).toBeVisible();
});

test("the full agenda goes week by week and filters by sport", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Modalidades", exact: true }).click();
	await page.getByRole("link", { name: "Agenda de jogos" }).click();
	await expect(page).toHaveURL(/\/agenda$/);
	await expect(page.getByText("Adiado").first()).toBeVisible();
	await expect(page.getByText("Hora a confirmar").first()).toBeVisible();

	await page.getByRole("button", { name: "Voleibol" }).click();
	await expect(page.getByText("Futsal, Infantis A")).toHaveCount(0);

	await page.getByRole("button", { name: "Todas" }).click();
	await page.getByRole("button", { name: "Semana seguinte" }).click();
	await expect(page.getByRole("button", { name: "Esta semana" })).toBeVisible();
	await expect(page.getByText("Infantis A").first()).toBeVisible();
});

test("the agenda works on a phone", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/agenda");
	await expect(page.getByRole("button", { name: "Semana seguinte" })).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - window.innerWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
