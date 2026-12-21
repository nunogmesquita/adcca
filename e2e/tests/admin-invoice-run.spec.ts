import { expect, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { seedCoachTeam, signInAsAdmin } from "../fixtures/coach";

test("the admin issues the month's missing invoices, from its payment day on", async ({ page }) => {
	const team = seedCoachTeam("Benjamins", 1);
	const athleteId = team.athletes[0]?.id;
	// Enrolled from the 1st: an enrolment starting late in the month is first billed the next one,
	// so a start of today would leave nothing to issue after the 20th.
	sql(`
		UPDATE enrollments SET effective_start_date = date_trunc('month', CURRENT_DATE)::date
		WHERE athlete_id = '${athleteId}'
	`);
	const lisbon = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
	const [year, month, day] = lisbon.split("-").map(Number) as [number, number, number];
	const referenceMonth = `${year}-${String(month).padStart(2, "0")}`;
	const paymentDay = Number(sql("SELECT payment_day_of_month FROM association_settings").trim());
	const invoicesOfFamily = () =>
		sql(`
			SELECT count(*) FROM invoices i JOIN athletes a ON a.parent_id = i.parent_id
			WHERE a.id = '${athleteId}' AND i.reference_month = '${referenceMonth}'
		`).trim();

	await signInAsAdmin(page);
	await page.goto("/admin/financeiro/registos");
	// When the header is crowded its buttons fold into "Mais ações".
	const run = page.getByRole("button", { name: "Emitir faturas em falta" });
	const more = page.getByRole("button", { name: "Mais ações" });
	await expect(run.or(more).first()).toBeVisible();
	if (!(await run.isVisible())) await more.click();
	await run.click();

	// Before the payment day the run issues nothing; from it on, the new family gets its invoice.
	if (day < paymentDay) {
		await expect(page.getByText(/Ainda não chegou o dia de pagamento/)).toBeVisible();
		expect(invoicesOfFamily()).toBe("0");
	} else {
		// The run invoices every family in the database, which takes a while once other tests seeded theirs.
		await expect(page.getByText(/fatura\(s\) emitida\(s\)/)).toBeVisible({ timeout: 30_000 });
		expect(invoicesOfFamily()).toBe("1");
	}
});
