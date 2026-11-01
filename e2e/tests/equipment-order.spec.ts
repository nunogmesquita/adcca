import { expect, type Page, test } from "@playwright/test";

/**
 * The equipment order page is OTP-gated and the OTP can only be read from the backend container,
 * so this spec stubs the API and drives the real page.
 */

const ATHLETE = { id: "ath-1", name: "Maria Alice", birthDate: "2015-01-01" };

function item(id: string, name: string, extra: Record<string, unknown> = {}) {
	return {
		id,
		name,
		category: "Roupa",
		sport: null,
		level: null,
		price: 10,
		sortOrder: 0,
		imageUrl: null,
		imageDocumentId: null,
		availableSizes: null,
		active: true,
		...extra,
	};
}

const SIZES = ["6", "8", "10"];
const KIT_SHIRT = item("kit-shirt", "Camisola jogo", { availableSizes: SIZES });
const KIT_SHORTS = item("kit-shorts", "Calções jogo", { availableSizes: SIZES });
const KIT_SOCKS = item("kit-socks", "Meias", { price: 8 });
const EXTRA_BAG = item("extra-bag", "Mochila", { price: 20 });
const EXTRA_SHIRT = item("extra-shirt", "T-shirt treino", { price: 12, availableSizes: SIZES });

async function stubApi(page: Page, submitted: unknown[] = []) {
	await page.route("**/api/v1/enrollments/verify/request", (r) => r.fulfill({ status: 204 }));
	await page.route("**/api/v1/enrollments/verify/confirm", (r) =>
		r.fulfill({ json: { token: "tok", expiresInMinutes: 30 } }),
	);
	await page.route("**/api/v1/enrollments/my-athletes", (r) => r.fulfill({ json: [ATHLETE] }));
	await page.route("**/api/v1/equipment/items?*", (r) =>
		r.fulfill({
			json: {
				// Two activities, two kits: the shirt sits in both.
				kits: [
					{ name: "Futsal", price: 25, items: [KIT_SHIRT, KIT_SHORTS] },
					{ name: "Voleibol", price: 22, items: [KIT_SHIRT, KIT_SOCKS] },
				],
				extras: [EXTRA_BAG, EXTRA_SHIRT],
			},
		}),
	);
	await page.route("**/api/v1/equipment/orders", async (r) => {
		submitted.push(r.request().postDataJSON());
		await r.fulfill({ status: 201, json: {} });
	});
}

async function openItemsStep(page: Page) {
	await page.goto("/inscricoes/equipamentos");
	await page.getByLabel("Email").fill("pai@test.com");
	await page.getByRole("button", { name: "Enviar código" }).click();
	await page.getByLabel("Código de verificação").fill("123456");
	await page.getByRole("button", { name: "Confirmar" }).click();
	await page.getByRole("button", { name: /Maria Alice/ }).click();
	await page.getByRole("button", { name: /Continuar/ }).click();
}

/** Continue stays clickable; a step that is not complete simply does not advance. */
async function expectCanContinue(page: Page) {
	await page.getByRole("button", { name: /Continuar/ }).click();
	await expect(page.getByRole("heading", { name: "Resumo da encomenda" })).toBeVisible();
}

test("unticking a kit after choosing its sizes does not block Continue", async ({ page }) => {
	await stubApi(page);
	await openItemsStep(page);

	await page.getByRole("button", { name: "Selecionar kit Futsal" }).click();
	await page.getByLabel("Tamanho de Camisola jogo no kit Futsal").selectOption("8");
	await page.getByLabel("Tamanho de Calções jogo no kit Futsal").selectOption("8");
	await page.getByRole("button", { name: "Remover kit Futsal" }).click();

	// Only the bag is wanted.
	await page.getByRole("button", { name: "Aumentar Mochila" }).click();

	await expectCanContinue(page);
});

test("a size picked on an extra left at quantity 0 does not block Continue", async ({ page }) => {
	await stubApi(page);
	await openItemsStep(page);

	await page.getByRole("button", { name: "Aumentar Mochila" }).click();
	await page.getByLabel("Tamanho para T-shirt treino").selectOption("8");

	await expectCanContinue(page);
});

test("an extra stepped back down to 0 is left out and does not block Continue", async ({
	page,
}) => {
	await stubApi(page);
	await openItemsStep(page);

	await page.getByRole("button", { name: "Aumentar Mochila" }).click();
	await page.getByRole("button", { name: "Aumentar T-shirt treino" }).click();
	await page.getByLabel("Tamanho para T-shirt treino").selectOption("8");
	await page.getByRole("button", { name: "Diminuir T-shirt treino" }).click();

	await expectCanContinue(page);
	await expect(page.getByText("T-shirt treino")).toHaveCount(0);
});

test("an athlete in two activities buys both kits, each in full, though they share an item", async ({
	page,
}) => {
	const submitted: unknown[] = [];
	await stubApi(page, submitted);
	await openItemsStep(page);

	await page.getByRole("button", { name: "Selecionar kit Futsal" }).click();
	await page.getByRole("button", { name: "Selecionar kit Voleibol" }).click();
	await page.getByLabel("Tamanho de Camisola jogo no kit Futsal").selectOption("8");
	await page.getByLabel("Tamanho de Calções jogo no kit Futsal").selectOption("8");
	await page.getByLabel("Tamanho de Camisola jogo no kit Voleibol").selectOption("10");

	// 25 + 22: the shared shirt does not make the second kit cheaper.
	await expect(page.getByText("Total: 47.00 EUR")).toBeVisible();
	await expectCanContinue(page);
	await page.getByRole("button", { name: "Confirmar encomenda" }).click();

	await expect(page.getByRole("heading", { name: "Encomenda registada!" })).toBeVisible();
	expect(submitted).toEqual([
		{
			athleteId: "ath-1",
			kits: [
				{
					kitName: "Futsal",
					quantity: 1,
					sizes: { "kit-shirt": "8", "kit-shorts": "8" },
				},
				{ kitName: "Voleibol", quantity: 1, sizes: { "kit-shirt": "10" } },
			],
			items: [],
		},
	]);
});
