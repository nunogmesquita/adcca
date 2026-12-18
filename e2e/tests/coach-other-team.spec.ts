import { expect, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { seedCoachTeam, shortName, signInAsCoach } from "../fixtures/coach";

test("a coach reads another coach's team of their sport, but cannot change it", async ({
	page,
}) => {
	// The coach's own futsal team, and a colleague's: the signed-in coach is taken off the second.
	seedCoachTeam("Iniciados", 1);
	const theirs = seedCoachTeam("Juvenis", 2);
	sql(`DELETE FROM team_coaches WHERE team_id = '${theirs.teamId}'`);
	// Both players share a short name: the row's button carries the full one.
	const player = page.getByRole("button", { name: `${theirs.athletes[0]?.name}: Ver` });

	await signInAsCoach(page);
	await page.goto(`${theirs.teamUrl}/plantel`);

	await expect(player).toBeVisible();
	await expect(page.getByText(/Só consulta/)).toBeVisible();

	// The player's dialog only shows the record: no Guardar.
	await player.click();
	await expect(page.getByRole("dialog")).toBeVisible();
	await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
});

test("a coach cannot open a team of a sport they never had", async ({ page }) => {
	// A sport no coach of the test data ever had a team of.
	const team = seedCoachTeam("Sub-12", 2, `E2E ${Date.now()}`);
	sql(`DELETE FROM team_coaches WHERE team_id = '${team.teamId}'`);
	const player = shortName(team.athletes[0]?.name ?? "");

	await signInAsCoach(page);
	const teamResponse = page.waitForResponse((r) =>
		new URL(r.url()).pathname.endsWith(`/teams/${team.teamId}`),
	);
	await page.goto(`${team.teamUrl}/plantel`);

	expect((await teamResponse).status()).toBe(403);
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(page.getByText(player)).toHaveCount(0);
});
