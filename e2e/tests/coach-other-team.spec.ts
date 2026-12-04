import { expect, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { seedCoachTeam, shortName, signInAsCoach } from "../fixtures/coach";

test("a coach cannot open a team they don't coach", async ({ page }) => {
	const team = seedCoachTeam("Iniciados", 2);
	// Someone else's team: the signed-in coach is taken off it.
	sql(`DELETE FROM team_coaches WHERE team_id = '${team.teamId}'`);
	const player = shortName(team.athletes[0]?.name ?? "");

	await signInAsCoach(page);
	const teamResponse = page.waitForResponse((r) =>
		new URL(r.url()).pathname.endsWith(`/teams/${team.teamId}`),
	);
	await page.goto(`${team.teamUrl}/plantel`);

	const status = (await teamResponse).status();
	expect(status).toBe(403);
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(page.getByText(player)).toHaveCount(0);
});
