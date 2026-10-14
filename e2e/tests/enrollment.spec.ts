import { expect, test } from "@playwright/test";
import {
	acceptAndSubmit,
	answerExtraInfo,
	continueFromAthlete,
	pickActivity,
} from "../fixtures/enrollmentWizard";
import { routeS3ToLocalhost } from "../fixtures/storage";

test("a new athlete can be enrolled and upload a document", async ({ page }) => {
	// Unique per run so reruns against the same database never trip duplicate-athlete detection.
	const suffix = Date.now().toString(36);
	const athleteName = `Atleta E2E ${suffix}`;

	await page.goto("/inscricoes");
	await page.getByRole("button", { name: /Nova Inscrição/ }).click();

	await page.getByLabel("Nome completo").fill(athleteName);
	await page.getByLabel("Data de nascimento").fill("2016-05-10");
	await page.getByLabel("Género").selectOption({ label: "Masculino" });
	await page.getByLabel("Ano escolar").selectOption({ label: "4.º Ano" });
	await page.getByRole("button", { name: "Não", exact: true }).click();
	await continueFromAthlete(page);

	await pickActivity(page, /^Dança Criativa/);
	await answerExtraInfo(page);

	await expect(page.getByRole("heading", { name: /Encarregado\/a de Educação/ })).toBeVisible();
	await page.getByLabel("Nome completo").fill("Encarregado E2E");
	await page.getByLabel("Grau de parentesco").selectOption({ label: "Mãe" });
	await page.getByLabel("Email").fill(`e2e.new.${suffix}@example.com`);
	await page.getByLabel("Contacto").fill("912345678");
	await page.getByRole("button", { name: "Não", exact: true }).click();
	await page.getByRole("button", { name: "Continuar →" }).click();

	const response = await acceptAndSubmit(page);
	expect(response.status()).toBe(201);
	await expect(
		page.getByRole("heading", { name: "Inscrição submetida com sucesso!" }),
	).toBeVisible();

	await routeS3ToLocalhost(page);
	// The row label shortens the athlete to first and last name.
	const photoRow = page.getByText(/^Fotografia do /).locator("..");
	await photoRow.locator("input[type=file]").setInputFiles("fixtures/files/sample.pdf");
	await expect(page.getByText("sample.pdf")).toBeVisible();
});
