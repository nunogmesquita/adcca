import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedGame, signInAsCoach } from "../fixtures/coach";

test("a concussion keeps a player out until a clearance allows it", async ({ page }) => {
	const team = seedCoachTeam("Iniciados", 2);
	const [player] = team.athletes as [(typeof team.athletes)[0]];
	const game = await seedGame(team, 3, []);
	await signInAsCoach(page);

	await page.goto(`/treinador/atletas/${player.id}/fisico`);
	await page.getByRole("button", { name: "Registar lesão" }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByText("Mais detalhes").click();
	await dialog.getByLabel("Tipo").selectOption("CONCUSSAO");
	await dialog.getByRole("button", { name: "Guardar lesão" }).click();

	const way = page.getByRole("region", { name: "Regresso à competição" });
	await expect(way.getByText("Concussão: falta a alta médica")).toBeVisible();
	await expect(page.getByRole("button", { name: "Terminar lesão" })).toBeDisabled();
	await expect(page.getByRole("button", { name: "Apagar" })).toHaveCount(0);

	await way.getByRole("button", { name: "Passar a Em recuperação" }).click();
	await expect(way.getByRole("button", { name: "Voltar a Parado" })).toBeVisible();
	await expect(way.getByRole("button", { name: "Passar a Pronto para jogo" })).toBeDisabled();

	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);
	// Not cleared to play: flagged, but the coach may still call them up.
	const call = page.getByRole("button", { name: `Convocar ${player.name}` });
	await expect(call).toContainText("Lesão em aberto");
	await expect(call).toBeEnabled();
});
