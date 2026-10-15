import { expect, type Page } from "@playwright/test";

const next = (page: Page) => page.getByRole("button", { name: "Continuar →" });

/** Leaves the athlete step; 1.º–2.º CEB athletes first get the Hoopi notice. */
export async function continueFromAthlete(page: Page): Promise<void> {
	await next(page).click();
	const hoopi = page.getByRole("button", { name: "Entendi, continuar →" });
	if (await hoopi.isVisible()) await hoopi.click();
	await expect(page.getByRole("heading", { name: "Atividades disponíveis" })).toBeVisible();
}

export async function pickActivity(page: Page, sport: RegExp): Promise<void> {
	await page.getByRole("button", { name: sport }).first().click();
	await next(page).click();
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

/** Accepts the two mandatory declarations and submits; resolves with the API response. */
export async function acceptAndSubmit(page: Page) {
	await expect(page.getByRole("heading", { name: "Resumo e declarações" })).toBeVisible();
	const declarations = page.getByRole("checkbox");
	await declarations.nth(0).check();
	await declarations.nth(1).check();
	const response = page.waitForResponse(
		(r) => r.request().method() === "POST" && /\/api\/v1\/enrollments/.test(r.url()),
	);
	await page.getByRole("button", { name: "Submeter inscrição" }).click();
	return response;
}
