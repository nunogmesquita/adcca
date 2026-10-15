import { expect, test } from "@playwright/test";
import { readOtp, seedRenewableFamily } from "../fixtures/backend";
import { acceptAndSubmit, answerExtraInfo, pickActivity } from "../fixtures/enrollmentWizard";

test("a returning athlete can be renewed after email verification", async ({ page }) => {
	const family = seedRenewableFamily();

	await page.goto("/inscricoes");
	await page.getByRole("button", { name: /Renovação/ }).click();

	const requestedAt = new Date();
	await page.getByLabel("Email").fill(family.parentEmail);
	await page.getByRole("button", { name: "Enviar código" }).click();
	const code = await readOtp(family.parentEmail, requestedAt);
	await page.getByLabel("Código de verificação").fill(code);
	await page.getByRole("button", { name: "Confirmar" }).click();
	await page.getByRole("button", { name: new RegExp(family.athleteName) }).click();

	// Prefilled from last season, with the school year moved up one.
	await expect(page.getByLabel("Ano escolar")).toHaveValue("ANO_4");
	await pickActivity(page, /^Futsal/);

	await expect(page.getByLabel("Nome completo")).toHaveValue(family.athleteName);
	await page.getByRole("button", { name: "Continuar →" }).click();
	await answerExtraInfo(page);

	await expect(page.getByLabel("Email")).toHaveValue(family.parentEmail);
	await page.getByRole("button", { name: "Continuar →" }).click();

	const response = await acceptAndSubmit(page);
	expect(response.ok()).toBe(true);
	await expect(
		page.getByRole("heading", { name: "Inscrição submetida com sucesso!" }),
	).toBeVisible();
});
