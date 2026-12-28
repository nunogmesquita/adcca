import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedTraining, signInAsCoach } from "../fixtures/coach";

test("a training plan saves itself, with an exercise made on its own page", async ({ page }) => {
	const team = seedCoachTeam("Iniciados", 2);
	const training = await seedTraining(team);
	await signInAsCoach(page);

	await page.goto(`${team.teamUrl}/treinos/${training}`);
	const saved = page.locator("[data-bottom-bar]").getByText("Guardado");
	await page.getByRole("textbox", { name: "Objetivo 1" }).fill("Sair a jogar");
	await expect(saved).toBeVisible();

	const exercise = `Rondo ${training.slice(0, 8)}`;
	const main = page.getByRole("region", { name: "Parte fundamental" });
	await main.getByRole("button", { name: "Novo exercício" }).first().click();
	await page.getByRole("textbox", { name: "Nome *" }).fill(exercise);
	await page.getByRole("textbox", { name: "Descrição*" }).fill("Roda de passe");
	await page.getByRole("button", { name: "Guardar exercício" }).click();
	await expect(main.getByText(exercise)).toBeVisible();
	await expect(saved).toBeVisible();

	await page.reload();
	await expect(main.getByText(exercise)).toBeVisible();
	await expect(page.getByRole("textbox", { name: "Objetivo 1" })).toHaveValue("Sair a jogar");
});
