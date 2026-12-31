import { readdirSync } from "node:fs";
import { seedCoachTeam, seedGame, signInAsCoach } from "../fixtures/coach";
import { expect, test } from "../fixtures/test";

test("a coach opens and records a saved game with no network, and it is sent once there is one", async ({
	context,
	page,
}) => {
	// The whole app is saved first, over 200 files.
	test.slow();
	const team = seedCoachTeam("Juvenis", 6);
	// Tomorrow's: a game that is over is no longer saved.
	const game = await seedGame(team, 1, team.athletes);
	await signInAsCoach(page);

	// Opening the game with a network is what saves it, and the app, on this device.
	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);
	await page.locator("summary").filter({ hasText: "Jogo sem rede" }).click();
	await expect(async () => {
		await page.getByRole("button", { name: "Atualizar agora" }).click();
		await expect(page.getByText("Pronto para jogar sem rede", { exact: true })).toBeVisible({
			timeout: 2_000,
		});
	}).toPass();

	await context.setOffline(true);
	await page.goto("/treinador");
	await page.getByRole("link", { name: /CD Monte/ }).click();

	await page.getByRole("button", { name: "Começar a registar" }).click();
	for (const shirt of [1, 2, 3, 4, 5]) {
		await page.getByRole("button", { name: new RegExp(`^${shirt} · Jogador`) }).click();
	}
	await page.getByRole("button", { name: "Confirmar titulares" }).click();
	await page
		.getByRole("dialog", { name: "Quem joga à baliza neste jogo?" })
		.getByRole("button", { name: /^1 · Jogador/ })
		.click();
	await page.getByRole("button", { name: "Iniciar jogo", exact: true }).click();
	await page.getByRole("button", { name: "Golo deles" }).click();
	await page
		.getByRole("dialog", { name: "Como foi o golo?" })
		.getByRole("button", { name: "Contra-ataque" })
		.click();
	const board = page.getByRole("region", { name: "Jogo ao vivo" });
	await expect(board.getByRole("img", { name: "0 - 1" })).toBeVisible();
	await expect(
		page.getByRole("status").filter({ hasText: /^Sem rede, \d+ por enviar$/ }),
	).toBeVisible();

	// The app opens at any of its addresses, with the game as it was left.
	await page.reload();
	await expect(board.getByRole("img", { name: "0 - 1" })).toBeVisible();

	// Every file of the build is on the device, also those of pages this test never opens.
	const files = readdirSync(new URL("../../frontend/dist/assets", import.meta.url));
	expect(files.length).toBeGreaterThan(100);
	const missing = await page.evaluate(
		async (paths) => {
			const found = await Promise.all(
				paths.map((path) =>
					fetch(path).then(
						(response) => response.ok,
						() => false,
					),
				),
			);
			return paths.filter((_, index) => !found[index]);
		},
		[...files.map((file) => `/assets/${file}`), "/images/logo-adcca.png"],
	);
	expect(missing, "files that do not open with no network").toEqual([]);

	await context.setOffline(false);
	await expect(page.getByRole("status").filter({ hasText: "Sincronizado" })).toBeVisible({
		timeout: 30_000,
	});
});
