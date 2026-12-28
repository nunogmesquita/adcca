import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedGame, shortName, signInAsCoach } from "../fixtures/coach";

test("a coach runs a game from the starters to the report, and the log survives a reload", async ({
	page,
}) => {
	const team = seedCoachTeam("Iniciados", 7);
	const game = await seedGame(team, 0, team.athletes);
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/jogos/${game}/ao-vivo`);

	await page.getByRole("button", { name: "Começar a registar" }).click();
	for (const shirt of [1, 2, 3, 4, 5]) {
		await page.getByRole("button", { name: new RegExp(`^${shirt} · Jogador`) }).click();
	}
	await page.getByRole("button", { name: "Confirmar titulares" }).click();
	// None of the five plays in goal on their record: the coach says who does, for this game.
	await page
		.getByRole("dialog", { name: "Quem joga à baliza neste jogo?" })
		.getByRole("button", { name: /^1 · Jogador/ })
		.click();
	// Exact: once the five are on, "Reiniciar jogo" also contains the words.
	await page.getByRole("button", { name: "Iniciar jogo", exact: true }).click();

	const board = page.getByRole("region", { name: "Jogo ao vivo" });
	await expect(board.getByText("1.ª parte")).toBeVisible();
	await expect(
		page.getByRole("region", { name: "Em campo" }).getByRole("button", { name: /, GR/ }),
	).toContainText(shortName((team.athletes[0] as (typeof team.athletes)[0]).name));

	// Our goal asks who scored and how it came; both can wait for half-time.
	await page.getByRole("button", { name: "Golo nosso" }).click();
	await page
		.getByRole("dialog", { name: "Quem marcou?" })
		.getByRole("button", { name: "Sem marcador" })
		.click();
	const goalType = page.getByRole("dialog", { name: "Como foi o golo?" });
	await goalType.getByRole("button", { name: "Depois" }).click();
	await expect(board.getByRole("img", { name: "1 - 0" })).toBeVisible();

	// Tap the bench, then the player coming off.
	await page.getByRole("region", { name: "Banco" }).getByRole("button", { name: /^6 · / }).click();
	await page.getByRole("region", { name: "Em campo" }).getByRole("button", { name: /^2 / }).click();
	await expect(
		page.getByRole("region", { name: "Em campo" }).getByRole("button", { name: /^6 / }),
	).toBeVisible();

	await expect(page.getByRole("status").filter({ hasText: "Sincronizado" })).toBeVisible();
	await page.reload();
	await expect(board.getByRole("img", { name: "1 - 0" })).toBeVisible();
	await expect(
		page.getByRole("region", { name: "Em campo" }).getByRole("button", { name: /^6 / }),
	).toBeVisible();

	await page.getByRole("button", { name: "Fim da parte" }).click();
	const halfTime = page.getByRole("region", { name: "Intervalo" });
	await halfTime.getByRole("button", { name: "Completar" }).click();
	const goal = page.getByRole("dialog", { name: "Completar golo" });
	await goal.getByRole("combobox", { name: /Origem/ }).selectOption({ label: "Jogada" });
	const scorer = team.athletes[3] as (typeof team.athletes)[0];
	await goal
		.getByRole("combobox", { name: /Marcador/ })
		.selectOption({ label: `4 · ${shortName(scorer.name)}` });
	await goal.getByRole("button", { name: /Guardar/ }).click();
	await expect(goal).toHaveCount(0);
	await expect(halfTime.getByRole("button", { name: "Completar" })).toHaveCount(0);

	await page
		.getByRole("group", { name: "Poucos erros não forçados" })
		.getByRole("button", { name: "Sim" })
		.click();

	await page.getByRole("button", { name: "Iniciar 2.ª parte" }).click();
	await expect(board.getByText("2.ª parte")).toBeVisible();
	await page.getByRole("button", { name: "Golo deles" }).click();
	await goalType.getByRole("button", { name: "Contra-ataque" }).click();
	await expect(board.getByRole("img", { name: "1 - 1" })).toBeVisible();
	await page.getByRole("button", { name: "Terminar jogo", exact: true }).click();
	await expect(board.getByText("Jogo terminado")).toBeVisible();

	await page.goto(`${team.teamUrl}/jogos/${game}/estatisticas`);
	const scorerRow = page.getByRole("row", { name: new RegExp(shortName(scorer.name)) }).first();
	await expect(scorerRow).toContainText("1");
	await expect(page.getByRole("row", { name: /Ataque organizado/ })).toContainText("1");
	await expect(page.getByRole("row", { name: /^GR\+3x1/ })).toBeVisible();
});
