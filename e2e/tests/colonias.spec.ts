import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { confirmEmailInDialog } from "../fixtures/enrollmentWizard";

const next = /Continuar/;

test("a new child gets a Colónias place after the parent verifies their email", async ({
	page,
}) => {
	const suffix = Date.now().toString(36);
	const parentEmail = `e2e.colonias.${suffix}@example.com`;
	const edition = `Colónias E2E ${suffix}`;
	const season = sql("SELECT name FROM seasons WHERE is_active").trim();
	sql(`
		INSERT INTO colonias_editions (id, name, start_date, end_date, season, price, max_capacity, waitlist_enabled, is_open, created_at, updated_at)
		VALUES ('${randomUUID()}', '${edition}', '2027-07-12', '2027-07-16', '${season}', 130.00, 30, FALSE, TRUE, NOW(), NOW());
	`);

	await page.goto("/inscricoes/colonias");
	await page.getByRole("button", { name: /Nova criança/ }).click();

	await page.getByLabel("Nome completo").fill(`Criança Colónias ${suffix}`);
	await page.getByLabel("Data de nascimento").fill("2017-03-10");
	await page.getByLabel("Ano escolar").selectOption({ label: "3.º Ano" });
	await page.getByRole("button", { name: next }).click();

	await page.getByLabel("Nome", { exact: true }).fill("Encarregado Colónias E2E");
	await page.getByLabel("Email").fill(parentEmail);
	await page.getByLabel("Telemóvel").fill("912345678");
	await page.getByRole("button", { name: next }).click();

	await page.getByRole("button", { name: new RegExp(edition) }).click();
	await page.getByRole("button", { name: next }).click();

	await expect(page.getByRole("heading", { name: "Resumo da inscrição" })).toBeVisible();
	await expect(page.getByText(edition)).toBeVisible();
	const response = page.waitForResponse(
		(r) =>
			r.request().method() === "POST" &&
			new URL(r.url()).pathname === "/api/v1/colonias/enrollments",
	);
	await page.getByRole("button", { name: "Confirmar inscrição" }).click();
	await confirmEmailInDialog(page, parentEmail);

	expect((await response).status()).toBe(201);
	await expect(page.getByRole("heading", { name: "Inscrição efetuada!" })).toBeVisible();
	expect(
		sql(
			`SELECT count(*) FROM colonias_enrollments e JOIN colonias_editions d ON d.id = e.edition_id WHERE d.name = '${edition}' AND NOT e.waitlisted`,
		).trim(),
	).toBe("1");
});
