import { type SeededTeam, seedCoachTeam, seedGame, signInAsAdmin } from "../fixtures/coach";
import { expectNoSidewaysScroll } from "../fixtures/layout";
import { expect, type Locator, type Page, test } from "../fixtures/test";

async function boxOf(locator: Locator) {
	await expect(locator).toBeVisible();
	const box = await locator.boundingBox();
	if (!box) throw new Error("no box: the element is not laid out");
	return { left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height };
}

/** A game of each sport today, on the admin's week; gives the row of each. */
async function openWeek(page: Page) {
	const futsal = seedCoachTeam("Iniciados", 1);
	const volleyball = seedCoachTeam("Infantis", 1, "Voleibol");
	await seedGame(futsal, 0, futsal.athletes, "SC Maximinos");
	await seedGame(volleyball, 0, volleyball.athletes, "Leixões SC");
	await signInAsAdmin(page);
	await page.goto("/admin/jogos");
	// From Monday to Friday the page opens on the week before.
	const thisWeek = page.getByRole("button", { name: "Semana atual" });
	await expect(thisWeek).toBeVisible();
	if (await thisWeek.isEnabled()) await thisWeek.click();
	const row = (team: SeededTeam) => page.getByRole("listitem").filter({ hasText: team.name });
	return { futsal: row(futsal), volleyball: row(volleyball) };
}

test("on a phone, Editar leaves the score of a game free to type and save", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	const { futsal } = await openWeek(page);
	await expectNoSidewaysScroll(page);

	const typed = [futsal.getByLabel("Resultado ADCCA"), futsal.getByLabel("Resultado SC Maximinos")];
	for (const input of typed) await input.fill("2");
	const edit = await boxOf(futsal.getByRole("button", { name: "Editar jogo" }));
	for (const part of [...typed, futsal.getByRole("button", { name: "Guardar" })]) {
		const box = await boxOf(part);
		const apart =
			box.right <= edit.left ||
			box.left >= edit.right ||
			box.bottom <= edit.top ||
			box.top >= edit.bottom;
		expect(apart).toBe(true);
	}
	await futsal.getByRole("button", { name: "Guardar" }).click();
	await expect(futsal.getByRole("button", { name: "Guardar" })).toBeHidden();
	await expect(futsal.getByLabel("Resultado SC Maximinos")).toHaveValue("2");
});

test("on a phone, a team's season fits the screen", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	const team = seedCoachTeam("Juvenis", 1);
	await signInAsAdmin(page);
	await page.goto(`/admin/jogos?vista=epoca&team=${team.teamId}`);

	await expect(page.getByRole("heading", { name: "Marcar várias jornadas" })).toBeVisible();
	await expectNoSidewaysScroll(page);
});

test("on a computer, the games of every sport line up", async ({ page }) => {
	const { futsal, volleyball } = await openWeek(page);

	const pairs: [Locator, Locator][] = [
		[futsal.getByText("ADCCA", { exact: true }), volleyball.getByText("ADCCA", { exact: true })],
		[futsal.getByLabel("Resultado ADCCA"), volleyball.getByRole("button", { name: "Sets" })],
	];
	for (const [ours, theirs] of pairs) {
		expect((await boxOf(ours)).left).toBeCloseTo((await boxOf(theirs)).left, 0);
	}
});
