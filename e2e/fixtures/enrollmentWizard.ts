import { expect, type Page } from "@playwright/test";
import { readOtp } from "./backend";

const next = (page: Page) => page.getByRole("button", { name: "Continuar" });

/** The wizard opens on the activities step; chooses an activity and moves on to the athlete. */
export async function pickActivity(page: Page, sport: RegExp): Promise<void> {
	await expect(page.getByRole("heading", { name: "Atividades", exact: true })).toBeVisible();
	await page.getByRole("button", { name: sport }).first().click();
	await next(page).click();
	// A renewal already knows the athlete's gender, and the heading follows it.
	await expect(page.getByRole("heading", { name: /^Dados d(o|a|o\/a) atleta$/ })).toBeVisible();
}

/** Fills the birth date and school year that open the activity list. */
export async function enterAge(page: Page, birthDate: string, schoolYear: string): Promise<void> {
	await page.getByLabel("Data de nascimento").fill(birthDate);
	await page.getByLabel("Ano escolar").selectOption({ label: schoolYear });
}

/** Picks "Sim" or "Não" in the yes/no question whose text matches. */
export async function answerYesNo(
	page: Page,
	question: RegExp,
	answer: "Sim" | "Não",
): Promise<void> {
	await page.getByRole("group", { name: question }).getByText(answer, { exact: true }).click();
}

/** Answers "no" to both the sibling and the coach's-child questions. */
export async function answerExtraInfo(page: Page): Promise<void> {
	await expect(page.getByRole("heading", { name: "Mais informação" })).toBeVisible();
	await answerYesNo(page, /irmão/, "Não");
	await answerYesNo(page, /treinador/, "Não");
	await next(page).click();
}

/**
 * Confirms [email] in the verification dialog a public sign-up opens on submit: requests the code,
 * reads it from the backend log and enters it.
 */
export async function confirmEmailInDialog(page: Page, email: string): Promise<void> {
	const dialog = page.getByRole("dialog", { name: "Confirme o seu email" });
	await expect(dialog.getByLabel("Email")).toHaveValue(email);
	const requestedAt = new Date();
	await dialog.getByRole("button", { name: "Enviar código" }).click();
	const code = await readOtp(email, requestedAt);
	await dialog.getByLabel("Código de verificação").fill(code);
	await dialog.getByRole("button", { name: "Confirmar" }).click();
}

/**
 * Accepts the two mandatory declarations and submits; resolves with the API response. A new
 * athlete's sign-up first confirms [verifyEmail]; a renewal was verified before it started.
 */
export async function acceptAndSubmit(page: Page, verifyEmail?: string) {
	await expect(page.getByRole("heading", { name: "Resumo e declarações" })).toBeVisible();
	const declarations = page.getByRole("checkbox");
	await declarations.nth(0).check();
	await declarations.nth(1).check();
	// Only the submission itself, not the verify/request and verify/confirm calls.
	const response = page.waitForResponse(
		(r) =>
			r.request().method() === "POST" &&
			/\/api\/v1\/enrollments(\/renew)?$/.test(new URL(r.url()).pathname),
	);
	await page.getByRole("button", { name: "Submeter inscrição" }).click();
	if (verifyEmail) await confirmEmailInDialog(page, verifyEmail);
	return response;
}
