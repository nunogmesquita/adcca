import { expect, test } from "@playwright/test";

test("home page links through to enrollments from the menu", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

	await page.getByRole("button", { name: "Inscrições", exact: true }).click();
	await page
		.getByRole("link", { name: /^Época/ })
		.first()
		.click();
	await expect(page).toHaveURL(/\/inscricoes$/);
	await expect(page.getByRole("heading", { name: "Que inscrição quer fazer?" })).toBeVisible();
	await expect(page.getByRole("main").getByText("Época 2026/2027", { exact: true })).toBeVisible();
});

test("schedules list the seeded activities and filter by sport", async ({ page }) => {
	await page.goto("/horarios");
	await expect(page.getByRole("heading", { name: "Horários de treino" })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Petizes", level: 3 })).toBeVisible();

	await page.getByRole("combobox", { name: /Modalidade/ }).selectOption({ label: "Xadrez" });
	await expect(page).toHaveURL(/modalidade=Xadrez/);
	const cards = page.getByRole("article");
	await expect(cards.first()).toBeVisible();
	for (const text of await cards.allTextContents()) expect(text).toMatch(/^Xadrez/);
});

test("a coach applies from the footer's recruitment link", async ({ page }) => {
	await page.goto("/");
	await page
		.getByRole("navigation", { name: "O clube" })
		.getByRole("link", { name: "Trabalhe connosco" })
		.click();
	await expect(page).toHaveURL(/\/trabalhar-connosco$/);
	await expect(page.getByRole("heading", { name: "Trabalhe connosco", level: 1 })).toBeVisible();

	await page.getByText("Treinador", { exact: true }).click();
	await page.getByLabel("Nome").fill("Ana Silva");
	await page.getByLabel("Telemóvel").fill("912345678");
	await page.getByRole("checkbox").check();
	await page.getByRole("button", { name: "Enviar candidatura" }).click();

	await expect(page.getByRole("status")).toContainText("Candidatura enviada");
});

test("unknown routes show the not-found page", async ({ page }) => {
	await page.goto("/pagina-que-nao-existe");
	await expect(page.getByRole("heading", { name: "Fora de jogo" })).toBeVisible();
});

for (const [path, heading] of [
	["sucesso", "Pagamento recebido"],
	["erro", "Não foi possível concluir o pagamento"],
	["cancelado", "Pagamento cancelado"],
] as const) {
	test(`the ifthenpay redirect /pagamento/${path} shows its result page`, async ({ page }) => {
		await page.goto(`/pagamento/${path}`);
		await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
		await expect(page.getByRole("link", { name: "Ir para o início" })).toBeVisible();
	});
}
