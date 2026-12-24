import { expect, test } from "@playwright/test";
import { seedCoachTeam, seedTraining, signInAsAdmin, signInAsCoach } from "../fixtures/coach";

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

test("a coach of another sport marks who missed the training and why, on a phone", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	const team = seedCoachTeam("Iniciação", 3, "Dança Criativa");
	await seedTraining(team);
	await signInAsCoach(page);
	await page.goto(team.teamUrl);

	await expect(page.getByText("3 presentes, 0 faltas")).toBeVisible();
	// The seeded athletes share their short name, so the second is picked by its place.
	await page
		.getByRole("button", { name: /: Faltou$/ })
		.nth(1)
		.click();
	await page.getByText("Doença", { exact: true }).click();
	await page.getByRole("button", { name: "Guardar", exact: true }).click();
	await expect(page.getByText("Presenças guardadas")).toBeVisible();
	await expect(page.getByRole("navigation", { name: "Treinos da equipa" })).toContainText("2 de 3");

	await page.reload();
	await expect(page.getByText("Faltou: doença")).toBeVisible();
	await expect(page.getByText("2 presentes, 1 falta")).toBeVisible();
});

test("the admin marks a training its coach left unmarked", async ({ page }) => {
	const team = seedCoachTeam("Iniciação", 2, "Karaté");
	const training = await seedTraining(team);
	await signInAsAdmin(page);
	await page.goto("/admin/presencas?vista=por-marcar&modalidade=Karat%C3%A9");

	await page.locator(`a[href$="${training}"]`).click();
	await expect(page.getByText("2 presentes, 0 faltas")).toBeVisible();
	await page
		.getByRole("button", { name: /: Faltou$/ })
		.first()
		.click();
	await page.getByText("Doença", { exact: true }).click();
	await page.getByRole("button", { name: "Guardar", exact: true }).click();
	await expect(page.getByText("Presenças guardadas")).toBeVisible();

	await page.getByRole("main").getByRole("link", { name: "Presenças" }).click();
	await expect(page.locator(`a[href$="${training}"]`)).toHaveCount(0);
});
