import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedGame, shortName, signInAsCoach } from "../fixtures/coach";

const tab = (page: import("@playwright/test").Page, name: string) =>
	page.getByRole("link", { name, exact: true });

test("a volleyball team has plans, games, stats and physical, but no live game or caderno", async ({
	page,
}) => {
	const team = seedCoachTeam("Infantis", 2, "Voleibol");
	const game = await seedGame(team, -1, team.athletes, "Leixões SC");
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/plantel`);

	for (const name of ["Planos", "Jogos", "Estatísticas", "Plantel", "Físico"]) {
		await expect(tab(page, name)).toBeVisible();
	}
	await expect(tab(page, "Aquecimento")).toHaveCount(0);
	await expect(tab(page, "Caderno")).toHaveCount(0);

	await page.goto(`${team.teamUrl}/jogos/${game}/ao-vivo`);
	await expect(page).toHaveURL(new RegExp(`/jogos/${game}/convocatoria$`));
	await expect(tab(page, "Ao vivo")).toHaveCount(0);
	await expect(tab(page, "Esforço")).toBeVisible();
});

test("a volleyball result is typed set by set, and the season adds it up", async ({ page }) => {
	const team = seedCoachTeam("Iniciadas", 2, "Voleibol");
	const game = await seedGame(team, -1, team.athletes, "Sporting CB");
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/jogos/${game}/convocatoria`);

	await page.getByRole("button", { name: "Adicionar resultado" }).click();
	const points: [string, string][] = [
		["25", "20"],
		["18", "25"],
		["25", "23"],
		["25", "10"],
	];
	await page.getByRole("button", { name: "Adicionar set" }).click();
	for (const [index, [ours, theirs]] of points.entries()) {
		await page.getByLabel(`${index + 1}.º set · ADCCA`).fill(ours);
		await page.getByLabel(`${index + 1}.º set · Adversário`).fill(theirs);
	}
	await page.getByRole("button", { name: "Guardar", exact: true }).click();
	// Saved: the score is a button again, to edit it later.
	await expect(page.getByRole("button", { name: "Editar resultado" })).toBeVisible();
	await expect(page.getByText("3 – 1").first()).toBeVisible();
	await expect(page.getByText("25-20 · 18-25 · 25-23 · 25-10").first()).toBeVisible();

	await page.goto(`${team.teamUrl}/estatisticas`);
	await expect(page.getByText("Sets ganhos e perdidos")).toBeVisible();
	await expect(page.getByText("3-1", { exact: true })).toBeVisible();
});

test("a volleyball game's effort is typed with the minutes each player played", async ({
	page,
}) => {
	const team = seedCoachTeam("Infantis", 2, "Voleibol");
	const game = await seedGame(team, -1, team.athletes, "AJ Fânzeres");
	const [first] = team.athletes as [(typeof team.athletes)[0]];
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/jogos/${game}/esforco`);

	await expect(page.getByRole("textbox", { name: `Minutos: ${first.name}` })).toHaveValue("120");
	await page.getByRole("textbox", { name: `Minutos: ${first.name}` }).fill("45");
	await page.getByRole("combobox", { name: `Esforço: ${first.name}` }).selectOption("6");
	// The panel is re-rendered once the save lands, so the "saved" note can't be relied on; the
	// reload below proves the values were kept.
	const saved = page.waitForResponse(
		(response) => response.url().endsWith("/effort") && response.request().method() === "PUT",
	);
	await page.getByRole("button", { name: "Guardar esforço" }).click();
	expect((await saved).ok()).toBe(true);

	await page.reload();
	await expect(page.getByRole("textbox", { name: `Minutos: ${first.name}` })).toHaveValue("45");
	await expect(page.getByText("270")).toBeVisible();
});

test("volleyball positions are offered from the Infantis, and not to the Minis", async ({
	page,
}) => {
	const infantis = seedCoachTeam("Infantis", 1, "Voleibol");
	const minis = seedCoachTeam("Minis A", 1, "Voleibol");
	await signInAsCoach(page);

	await page.goto(`${infantis.teamUrl}/plantel`);
	await page
		.getByText(shortName(infantis.athletes[0]?.name ?? ""))
		.first()
		.click();
	await expect(page.getByRole("option", { name: "Líbero" })).toBeAttached();
	await expect(page.getByRole("option", { name: "Pivô" })).toHaveCount(0);

	await page.goto(`${minis.teamUrl}/plantel`);
	await page
		.getByText(shortName(minis.athletes[0]?.name ?? ""))
		.first()
		.click();
	await expect(page.getByRole("combobox", { name: /Posição/ })).toHaveCount(0);
});

test("a team of a sport without the whole portal has only its plans and roster", async ({
	page,
}) => {
	const team = seedCoachTeam("Iniciação", 1, "Xadrez");
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/fisico`);
	await expect(page).toHaveURL(new RegExp(`${team.teamUrl}/planos$`));
	await expect(tab(page, "Plantel")).toBeVisible();
	await expect(tab(page, "Jogos")).toHaveCount(0);
	await expect(tab(page, "Físico")).toHaveCount(0);
});
