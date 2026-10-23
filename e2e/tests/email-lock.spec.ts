import { expect, test } from "@playwright/test";
import { readOtp, sql } from "../fixtures/backend";

test("too many wrong codes lock the email and the parent is told until when", async ({ page }) => {
	const email = `e2e.lock.${Date.now().toString(36)}@example.com`;
	// Nine wrong codes already counted (across earlier codes); the next one locks the email.
	sql(`INSERT INTO otp_failures (email, failures, window_start) VALUES ('${email}', 9, NOW())`);

	await page.goto("/inscricoes");
	await page.getByRole("link", { name: /Renovação/ }).click();
	const requestedAt = new Date();
	await page.getByLabel("Email").fill(email);
	await page.getByRole("button", { name: "Enviar código" }).click();
	const code = await readOtp(email, requestedAt);
	const wrongCode = String((Number(code) + 1) % 1_000_000).padStart(6, "0");
	await page.getByLabel("Código de verificação").fill(wrongCode);
	await page.getByRole("button", { name: "Confirmar" }).click();

	await expect(page.getByRole("alert")).toContainText(
		/este email está bloqueado até às \d{2}:\d{2}\. Tente novamente depois ou contacte info@adcca\.pt\./,
	);

	// Even the right code is refused while the lock lasts.
	await page.getByLabel("Código de verificação").fill(code);
	await page.getByRole("button", { name: "Confirmar" }).click();
	await expect(page.getByRole("alert")).toContainText("bloqueado");
	expect(
		sql(`SELECT locked_until IS NOT NULL FROM otp_failures WHERE email = '${email}'`).trim(),
	).toBe("t");
});
