import { expect, test } from "@playwright/test";
import { confirmEmailInDialog } from "../fixtures/enrollmentWizard";

const next = /Continuar/;

/** A valid NIF that differs on every run: a child is identified by it, so a fixed one is refused
 * as "already with another guardian" the second time the suite meets the same database. */
function uniqueNif(): string {
	const digits = [2, ...Array.from({ length: 7 }, () => Math.floor(Math.random() * 10))];
	const sum = digits.reduce((total, digit, index) => total + digit * (9 - index), 0);
	const check = 11 - (sum % 11);
	return [...digits, check >= 10 ? 0 : check].join("");
}

test("a new child is signed up for Férias Desportivas after the parent verifies their email", async ({
	page,
}) => {
	const suffix = Date.now().toString(36);
	const parentEmail = `e2e.ferias.${suffix}@example.com`;

	await page.goto("/inscricoes/ferias-desportivas");
	await page.getByRole("button", { name: /^Natal .*Inscrições abertas/ }).click();
	await page.getByRole("button", { name: /Nova criança/ }).click();

	await page.getByLabel("Nome completo").fill(`Criança Férias ${suffix}`);
	await page.getByLabel("Data de nascimento").fill("2016-05-10");
	await page.getByLabel("NIF da criança").fill(uniqueNif());
	await page.getByRole("button", { name: next }).click();

	await page.getByLabel("Nome", { exact: true }).fill("Encarregado Férias E2E");
	await page.getByLabel("Email").fill(parentEmail);
	await page.getByLabel("Telemóvel").fill("912345678");
	await page.getByRole("button", { name: next }).click();

	await page.getByRole("checkbox").first().check();
	await page.getByRole("button", { name: next }).click();

	await expect(page.getByRole("heading", { name: "Resumo da inscrição" })).toBeVisible();
	await page.getByLabel(/fisicamente apto/).check();
	await page.getByLabel(/não tem quaisquer contraindicações/).check();
	const response = page.waitForResponse(
		(r) =>
			r.request().method() === "POST" &&
			new URL(r.url()).pathname === "/api/v1/ferias-desportivas/enrollments",
	);
	await page.getByRole("button", { name: "Confirmar inscrição" }).click();
	// The sign-up is sent only once the parent confirms the form's email with a code.
	await confirmEmailInDialog(page, parentEmail);

	expect((await response).status()).toBe(201);
	await expect(page.getByRole("heading", { name: "Inscrição efetuada!" })).toBeVisible();
});
