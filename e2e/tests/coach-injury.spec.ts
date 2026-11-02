import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedGame, signInAsCoach } from "../fixtures/coach";

test("a concussion keeps a player out until the stages and a clearance allow it", async ({
	page,
}) => {
	const team = seedCoachTeam("Iniciados", 2);
	const [player] = team.athletes as [(typeof team.athletes)[0]];
	const game = await seedGame(team, 3, []);
	await signInAsCoach(page);

	await page.goto(`/treinador/atletas/${player.id}/fisico`);
	await page.getByRole("button", { name: "Registar lesão" }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("combobox").first().selectOption("CONCUSSAO");
	await dialog.getByRole("button", { name: "Guardar lesão" }).click();

	const way = page.getByRole("region", { name: "Regresso à competição" });
	await expect(way.getByText("Concussão: falta a alta médica")).toBeVisible();
	await expect(page.getByRole("button", { name: "Terminar lesão" })).toBeDisabled();
	await expect(page.getByRole("button", { name: "Apagar" })).toHaveCount(0);

	for (const stage of [1, 2, 3]) {
		await way.getByRole("button", { name: `Passar à etapa ${stage}` }).click();
		await expect(way.getByRole("button", { name: `Recuar à etapa ${stage - 1}` })).toBeVisible();
	}
	await expect(way.getByRole("button", { name: "Passar à etapa 4" })).toBeDisabled();

	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);
	await expect(page.getByRole("button", { name: new RegExp(player.name) })).toBeDisabled();
});
