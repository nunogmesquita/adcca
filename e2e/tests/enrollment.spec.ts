import { expect, test } from "@playwright/test";
import {
	acceptAndSubmit,
	answerExtraInfo,
	answerYesNo,
	enterAge,
	pickActivity,
} from "../fixtures/enrollmentWizard";
import { routeS3ToLocalhost } from "../fixtures/storage";

test("a new athlete can be enrolled after email verification and upload a document", async ({
	page,
}) => {
	// Unique per run so reruns against the same database never trip duplicate-athlete detection.
	const suffix = Date.now().toString(36);
	const athleteName = `Atleta E2E ${suffix}`;

	await page.goto("/inscricoes");
	await page.getByRole("link", { name: /Nova inscrição/ }).click();

	await enterAge(page, "2016-05-10", "4.º Ano");
	await pickActivity(page, /^Dança Criativa/);

	await page.getByLabel("Nome completo").fill(athleteName);
	await page.getByLabel("Género").selectOption({ label: "Masculino" });
	await answerYesNo(page, /alun(o|a|o\/a) de alguma escola/, "Não");
	await answerYesNo(page, /filh(o|a|o\/a) de educador/, "Não");
	await page.getByRole("button", { name: "Continuar" }).click();
	await answerExtraInfo(page);

	await expect(page.getByRole("heading", { name: /encarregado\/a de educação/ })).toBeVisible();
	await page.getByLabel("Nome completo").fill("Encarregado E2E");
	await page.getByLabel("Grau de parentesco").selectOption({ label: "Mãe" });
	const parentEmail = `e2e.new.${suffix}@example.com`;
	await page.getByLabel("Email").fill(parentEmail);
	await page.getByLabel("Telemóvel").fill("912345678");
	await answerYesNo(page, /WhatsApp/, "Não");
	await page.getByRole("button", { name: "Continuar" }).click();

	// The sign-up is sent only once the parent confirms the form's email with a code.
	const response = await acceptAndSubmit(page, parentEmail);
	expect(response.status()).toBe(201);
	await expect(
		page.getByRole("heading", { name: "Inscrição submetida com sucesso!" }),
	).toBeVisible();

	await routeS3ToLocalhost(page);
	// The row label shortens the athlete to first and last name.
	const cardRow = page
		.getByRole("listitem")
		.filter({ has: page.getByText(/^Documento de identificação do /) });
	await cardRow.getByRole("button", { name: "Enviar" }).click();
	const dialog = page.getByRole("dialog");
	await dialog.locator("input[type=file]").setInputFiles("fixtures/files/sample.pdf");
	await dialog.getByRole("button", { name: "Enviar" }).click();
	await expect(cardRow.getByText("sample.pdf")).toBeVisible();
});
