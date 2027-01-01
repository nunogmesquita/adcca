import { randomUUID } from "node:crypto";
import { sql } from "../fixtures/backend";
import { seedCoachTeam, signInAsAdmin } from "../fixtures/coach";
import { expect, type Page, test } from "../fixtures/test";

/** An athlete in one futsal activity, at 27 € a month. */
function seedAthlete() {
	const athleteId = seedCoachTeam("Benjamins", 1).athletes[0]?.id as string;
	const guardianId = sql(`SELECT parent_id FROM athletes WHERE id = '${athleteId}'`).trim();
	return { athleteId, guardianId };
}

const activityFee = (page: Page) => page.getByRole("button", { name: /^Futsal — Benjamins/ });

test("an activity's fixed fee shows as fixed, with its reason, until it is taken away", async ({
	page,
}) => {
	const { athleteId, guardianId } = seedAthlete();
	await signInAsAdmin(page);

	await page.goto(`/admin/atletas/${athleteId}`);
	await expect(activityFee(page)).toContainText("27,00 €/mês");
	await activityFee(page).click();
	await page.getByRole("button", { name: "Fixar valor" }).click();
	await page.getByLabel("Valor mensal (EUR)").fill("12.5");
	await page.getByLabel("Nota (opcional)").fill("Acordo com a direção");
	await page.getByRole("button", { name: "Confirmar" }).click();
	await expect(activityFee(page)).toContainText("Valor fixado");
	await expect(activityFee(page)).toContainText("12,50 €/mês");
	await expect(page.getByText("Nota: Acordo com a direção")).toBeVisible();

	await page.goto(`/admin/encarregados-educacao/${guardianId}`);
	await page.getByRole("button", { name: "Ver detalhe da mensalidade" }).click();
	await expect(page.getByText("Fixado", { exact: true })).toBeVisible();
	await expect(page.getByText("Acordo com a direção")).toBeVisible();

	await page.goto(`/admin/atletas/${athleteId}`);
	await activityFee(page).click();
	await page.getByRole("button", { name: "Editar valor fixado" }).click();
	await expect(page.getByLabel("Valor mensal (EUR)")).toHaveValue("12.5");
	await page.getByRole("button", { name: "Remover override" }).click();
	await expect(activityFee(page)).toContainText("27,00 €/mês");
	await expect(activityFee(page)).not.toContainText("Valor fixado");
});

test("a coach's child shows the discount on the guardian's page and in the enrolments", async ({
	page,
}) => {
	const { athleteId, guardianId } = seedAthlete();
	sql(`
		INSERT INTO coach_children (id, coach_id, athlete_id, created_at, updated_at)
		SELECT '${randomUUID()}', id, '${athleteId}', NOW(), NOW() FROM coaches WHERE cognito_sub IS NOT NULL LIMIT 1;
	`);
	await signInAsAdmin(page);

	await page.goto(`/admin/encarregados-educacao/${guardianId}`);
	const discount = page
		.locator("div")
		.filter({ hasText: /^Desconto filho de treinador/ })
		.last();
	await expect(discount).toContainText("Sim");

	await page.goto(`/admin/atletas/${athleteId}`);
	const enrolments = page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: "Histórico de inscrições" }) });
	await expect(enrolments.getByText("Filho de treinador")).toBeVisible();
});
