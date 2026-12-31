import { seedCoachTeam, seedGame, signInAsCoach } from "../fixtures/coach";
import { expect, test } from "../fixtures/test";

test("a player ticked as injured shows on the squad and the call-up until unticked", async ({
	page,
}) => {
	const team = seedCoachTeam("Iniciados", 2);
	const [player] = team.athletes as [(typeof team.athletes)[0]];
	const game = await seedGame(team, 3, []);
	await signInAsCoach(page);

	await page.goto(`${team.teamUrl}/plantel?atleta=${player.id}`);
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("checkbox", { name: "Lesionado" }).check();
	await dialog.getByLabel("Nota (opcional)").fill("Entorse no tornozelo");
	await dialog.getByRole("button", { name: "Guardar" }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page.getByRole("button", { name: new RegExp(player.name) })).toContainText(
		"Entorse no tornozelo",
	);

	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);
	// Injured: flagged, but the coach may still call them up.
	const call = page.getByRole("button", { name: `Convocar ${player.name}` });
	await expect(call).toContainText("Lesão em aberto");
	await expect(call).toBeEnabled();

	await page.goto(`/treinador/atletas/${player.id}`);
	const injured = page.getByRole("checkbox", { name: "Lesionado" });
	await expect(injured).toBeChecked();
	await injured.uncheck();
	await page.getByRole("button", { name: "Guardar", exact: true }).click();
	await expect(page.getByText("Guardado.")).toBeVisible();

	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);
	await expect(call).toBeVisible();
	await expect(call).not.toContainText("Lesão em aberto");
});
