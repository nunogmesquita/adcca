import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { seedCoachTeam, seedGame, signInAsAdmin, signInAsCoach } from "../fixtures/coach";

const GROUP = "https://chat.whatsapp.com/e2e-equipa";

const openSend = async (page: Page, url: string) => {
	await page.goto(url);
	await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
	const dialog = page.getByRole("dialog", { name: "Enviar convocatória" });
	await expect(dialog.getByText(/^convocatoria-iniciados-.*\.pdf$/)).toBeVisible();
	return dialog;
};

test("on a computer the call-up is copied, downloaded and the team's own group opens", async ({
	page,
	context,
}) => {
	const team = seedCoachTeam("Iniciados", 6);
	const game = await seedGame(team, 3, team.athletes);
	sql(`UPDATE teams SET whatsapp_group_link = '${GROUP}' WHERE id = '${team.teamId}'`);
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await context.route("https://chat.whatsapp.com/**", (route) =>
		route.fulfill({ body: "grupo", contentType: "text/html" }),
	);
	await signInAsCoach(page);
	const dialog = await openSend(page, `${team.teamUrl}/jogos/${game}/convocatoria`);

	const [download, group] = await Promise.all([
		page.waitForEvent("download"),
		context.waitForEvent("page"),
		dialog.getByRole("button", { name: "Copiar, descarregar e abrir grupo" }).click(),
	]);
	expect(
		readFileSync(await download.path())
			.subarray(0, 5)
			.toString(),
	).toBe("%PDF-");
	await expect(group).toHaveURL(GROUP);
	await page.bringToFront();
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toContain("ADCCA vs CD Monte");
	expect(copied).toMatch(/Obrigado e boa semana!$/);
});

test.describe("on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test("the PDF and the message go to the share menu, an injured player only flagged", async ({
		page,
	}) => {
		const team = seedCoachTeam("Iniciados", 6);
		const [hurt] = team.athletes;
		if (!hurt) throw new Error("no players");
		const game = await seedGame(team, 3, team.athletes);
		sql(`INSERT INTO athlete_injuries (id, athlete_id, started_on, created_at, updated_at)
			VALUES (gen_random_uuid(), '${hurt.id}', CURRENT_DATE, NOW(), NOW())`);
		await page.addInitScript(() => {
			const shared: { files: string[]; text?: string }[] = [];
			Object.assign(window, { shared });
			Object.assign(navigator, {
				canShare: () => true,
				share: async (data: ShareData) => {
					shared.push({ files: (data.files ?? []).map((f) => f.name), text: data.text });
				},
			});
		});
		await signInAsCoach(page);
		const dialog = await openSend(page, `${team.teamUrl}/jogos/${game}/convocatoria`);
		await expect(dialog.getByText(/lesão em aberto: Jogador/)).toBeVisible();
		await expect(dialog.getByText(/Falta o link do grupo/)).toBeVisible();

		await dialog.getByRole("button", { name: "Partilhar" }).click();
		await expect(dialog).toBeHidden();
		const [sent] = await page.evaluate(
			() => (window as unknown as { shared: { files: string[]; text?: string }[] }).shared,
		);
		expect(sent?.files[0]).toMatch(/^convocatoria-iniciados-.*\.pdf$/);
		expect(sent?.text).toContain("*Convocatória Iniciados");
	});
});

test("an admin gives a team its own WhatsApp group", async ({ page }) => {
	const team = seedCoachTeam("Iniciados", 1);
	const name = sql(`SELECT name FROM teams WHERE id = '${team.teamId}'`).trim();
	await signInAsAdmin(page);
	await page.goto("/admin/equipas");
	const card = page
		.locator("div")
		.filter({ has: page.getByRole("heading", { name, exact: true }) })
		.filter({ has: page.getByRole("button", { name: "Editar equipa" }) })
		.last();
	await card.getByRole("button", { name: "Editar equipa" }).click();
	const dialog = page.getByRole("dialog", { name: "Editar equipa" });
	await dialog.getByLabel("Link WhatsApp (opcional)").fill(GROUP);
	await dialog.getByRole("button", { name: "Guardar" }).click();
	await expect(dialog).toBeHidden();
	expect(sql(`SELECT whatsapp_group_link FROM teams WHERE id = '${team.teamId}'`).trim()).toBe(
		GROUP,
	);
});
