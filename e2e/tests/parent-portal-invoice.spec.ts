import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { readOtp, sql } from "../fixtures/backend";
import { seedCoachTeam } from "../fixtures/coach";

test("a parent signs in with a code, opens the month's invoice, and sees it under paid once settled", async ({
	page,
}) => {
	const team = seedCoachTeam("Traquinas", 1);
	const athleteId = team.athletes[0]?.id;
	const [parentId, email, enrollmentId] = sql(`
		SELECT p.id || '|' || p.email || '|' || e.id FROM athletes a
		JOIN parents p ON p.id = a.parent_id JOIN enrollments e ON e.athlete_id = a.id
		WHERE a.id = '${athleteId}'
	`)
		.trim()
		.split("|") as [string, string, string];
	const lisbon = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
	const referenceMonth = lisbon.slice(0, 7);
	const invoiceId = randomUUID();
	// What the month's run leaves: a sent invoice for the child's monthly fee.
	sql(`
		INSERT INTO invoices (id, parent_id, reference_month, gross_amount, credit_applied, net_amount, status, sent_at, due_date, created_at, updated_at)
		VALUES ('${invoiceId}', '${parentId}', '${referenceMonth}', 27.00, 0, 27.00, 'SENT', NOW(), CURRENT_DATE + 10, NOW(), NOW());
		INSERT INTO invoice_line_items (id, invoice_id, enrollment_id, athlete_id, description, amount, type, created_at)
		VALUES ('${randomUUID()}', '${invoiceId}', '${enrollmentId}', '${athleteId}', 'Mensalidade Futsal', 27.00, 'MONTHLY_FEE', NOW());
	`);

	await page.goto("/encarregado");
	const requestedAt = new Date();
	await page.getByLabel("Email").fill(email);
	await page.getByRole("button", { name: "Enviar código" }).click();
	await page.getByLabel("Código de verificação").fill(await readOtp(email, requestedAt));
	await page.getByRole("button", { name: "Confirmar" }).click();
	await expect(page).toHaveURL(/\/encarregado\/?$/);

	await page.goto("/encarregado/pagamentos");
	const open = page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: "Por pagar" }) });
	await expect(open.getByRole("link")).toHaveCount(1);
	await open.getByRole("link").click();

	await expect(page).toHaveURL(new RegExp(`/encarregado/pagamentos/${invoiceId}$`));
	await expect(page.getByRole("heading", { name: /^Fatura de/ })).toBeVisible();
	await expect(page.getByText("Mensalidade Futsal")).toBeVisible();
	await expect(page.getByText("27,00 €").first()).toBeVisible();
	// ifthenpay is off in the e2e stack: no reference is issued, and the page says to use the emailed one.
	await expect(
		page.getByText(/referências de pagamento ainda não estão disponíveis/),
	).toBeVisible();

	// Settled as ifthenpay's callback would (it is refused while the integration is off).
	sql(`
		UPDATE invoices SET status = 'PAID', paid_at = NOW() WHERE id = '${invoiceId}';
	`);
	await page.getByRole("link", { name: "Pagamentos" }).first().click();
	const paid = page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: "Pagas" }) });
	await expect(paid.getByRole("link")).toHaveCount(1);
	await expect(open).toHaveCount(0);
});
