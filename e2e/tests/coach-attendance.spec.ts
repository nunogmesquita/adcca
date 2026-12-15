import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedTraining, signInAsCoach } from "../fixtures/coach";

test("a coach records attendance with effort, and it comes back after a reload", async ({
	page,
}) => {
	const team = seedCoachTeam("Infantis", 3);
	const training = await seedTraining(team);
	const [present, late, absent] = team.athletes as [
		(typeof team.athletes)[0],
		(typeof team.athletes)[0],
		(typeof team.athletes)[0],
	];
	await signInAsCoach(page);
	await page.goto(`${team.teamUrl}/presencas/${training}`);

	const presence = (name: string) => page.getByRole("group", { name: `Presença de ${name}` });
	const effort = (name: string) =>
		page.getByRole("group", { name: new RegExp(`Esforço percebido.*${name}`) });

	await expect(presence(present.name).getByRole("radio", { name: "Presente" })).toBeChecked();
	// Effort is asked only once the coach turns it on for this training.
	await expect(effort(present.name)).toHaveCount(0);
	await page.getByRole("switch", { name: "Esforço percebido" }).click();
	await expect(page.getByRole("switch", { name: "Esforço percebido" })).toBeChecked();
	await effort(present.name).getByText("7", { exact: true }).click();
	await presence(absent.name).getByText("Falta", { exact: true }).click();
	await expect(effort(absent.name)).toHaveCount(0);
	await presence(late.name).getByText("Tarde", { exact: true }).click();
	await effort(late.name).getByText("5", { exact: true }).click();

	await page.getByRole("button", { name: /Guardar/ }).click();
	await expect(page.getByRole("button", { name: /Guardar/ })).toBeDisabled();

	await page.reload();
	await expect(effort(present.name).getByRole("radio", { name: "7" })).toBeChecked();
	await expect(
		presence(absent.name).getByRole("radio", { name: "Falta", exact: true }),
	).toBeChecked();
	await expect(effort(late.name).getByRole("radio", { name: "5" })).toBeChecked();
});
