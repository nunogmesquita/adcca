import { expect, type Page, test } from "@playwright/test";
import { sql } from "../fixtures/backend";
import { signInAsAdmin } from "../fixtures/coach";
import { answerMbway, freshPhone, payReference } from "../fixtures/ifthenpay";
import { type SeededArticle, seedArticle } from "../fixtures/shop";

async function fillBuyer(page: Page, name: string, phone: string) {
	await page.getByLabel("Nome").fill(name);
	await page.getByLabel("Email").fill("comprador.e2e@example.com");
	await page.getByLabel("Telemóvel").fill(phone);
}

/** Puts one [article] in the cart, from the Loja's list. */
async function addToCart(page: Page, article: SeededArticle, size?: string) {
	await page.getByRole("link", { name: article.name }).click();
	await expect(page.getByRole("heading", { level: 1, name: article.name })).toBeVisible();
	if (size) await page.getByText(size, { exact: true }).click();
	await page.getByRole("button", { name: "Juntar ao carrinho" }).click();
	await expect(page).toHaveURL(/\/loja\/carrinho$/);
}

/** On to the payment page; returns the order's token, from its address. */
async function placeOrder(page: Page): Promise<string> {
	await page.getByRole("button", { name: "Continuar para o pagamento" }).click();
	await expect(page).toHaveURL(/\/pagar\/[\w-]+$/);
	await expect(page.getByRole("heading", { name: "Como quer pagar?" })).toBeVisible();
	return page.url().split("/").pop() as string;
}

/** "912 345 678", as the page writes it. */
const spaced = (phone: string) => phone.replace(/(\d{3})(?=\d)/g, "$1 ");

async function expectNoSidewaysScroll(page: Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
}

for (const [device, viewport] of [
	["a computer", { width: 1280, height: 800 }],
	["a phone", { width: 390, height: 844 }],
] as const) {
	test(`on ${device}, a visitor buys two articles by MB WAY and the club hands them over`, async ({
		page,
		request,
		browser,
	}) => {
		await page.setViewportSize(viewport);
		const scarf = seedArticle("Cachecol", "12.00");
		const hat = seedArticle("Gorro", "10.50", ["S", "M"]);
		const phone = freshPhone();
		const buyer = `Compradora ${scarf.id.slice(0, 6)}`;

		await page.goto("/loja");
		await addToCart(page, scarf);
		await page.getByRole("link", { name: "Continuar a comprar" }).click();
		await addToCart(page, hat, "M");
		await expect(page.getByText("22,50 €").first()).toBeVisible();
		await expectNoSidewaysScroll(page);

		// Nothing filled in: it says what is missing instead of ordering.
		await page.getByRole("button", { name: "Continuar para o pagamento" }).click();
		await expect(page.getByText("Indique o seu nome.")).toBeVisible();
		await fillBuyer(page, buyer, phone);
		const token = await placeOrder(page);

		// The phone typed in the cart is already there.
		await expect(page.getByLabel("Número MB WAY")).toHaveValue(phone);
		await expectNoSidewaysScroll(page);
		await page.getByRole("button", { name: "Pagar 22,50 €" }).click();
		await expect(page.getByRole("heading", { name: "Aceite na app MB WAY" })).toBeVisible();
		await expect(page.getByText(`Enviámos o pedido para ${spaced(phone)}.`)).toBeVisible();

		await answerMbway(request, token, "ACCEPTED");
		// The page finds out by itself.
		await expect(page.getByRole("heading", { name: "Está pago. Obrigado!" })).toBeVisible({
			timeout: 15_000,
		});
		await page.getByRole("link", { name: "Ver a encomenda" }).click();
		const title = page.getByRole("heading", { level: 1, name: /^Encomenda L-/ });
		await expect(title).toBeVisible();
		const orderNumber = ((await title.textContent()) ?? "").replace("Encomenda ", "");
		await expect(page.getByText(scarf.name)).toBeVisible();
		await expectNoSidewaysScroll(page);

		const admin = await browser.newPage();
		await signInAsAdmin(admin);
		await admin.goto("/admin/equipamentos/loja");
		await admin.getByPlaceholder("Pesquisar por número, nome, email ou telemóvel").fill(buyer);
		await admin
			.getByRole("row")
			.filter({ hasText: orderNumber })
			.locator('a[href^="/admin/equipamentos/loja/"]')
			.first()
			.click();
		await expect(admin).toHaveURL(/\/admin\/equipamentos\/loja\/[\w-]+$/);
		await expect(admin.getByRole("heading", { name: `Encomenda ${orderNumber}` })).toBeVisible();
		const handOver = async (article: SeededArticle) => {
			const tick = admin.getByRole("checkbox", { name: `Entregue: ${article.name}` });
			await tick.click();
			await expect(tick).toBeChecked();
			await page.reload();
		};
		await handOver(scarf);
		await expect(page.getByText("Levantada em parte")).toBeVisible();
		await expect(page.getByText("Já levantado")).toHaveCount(1);
		await handOver(hat);
		await expect(page.getByText("Levantada", { exact: true })).toBeVisible();
		await admin.close();
	});
}

test("an order can be paid by reference, days later and from its own page", async ({
	page,
	request,
}) => {
	const scarf = seedArticle("Cachecol", "12.00");
	await page.goto("/loja");
	await addToCart(page, scarf);
	await fillBuyer(page, "Comprador Multibanco", freshPhone());
	const token = await placeOrder(page);

	await page.getByText("Paga com uma referência.").click();
	await page.getByRole("button", { name: "Ver referência" }).click();
	await expect(page.getByRole("heading", { name: "Pague com esta referência" })).toBeVisible();
	await expect(page.getByText("12345", { exact: true })).toBeVisible();

	// The link in the email opens the order, which says it is still to be paid.
	await page.goto(`/loja/encomenda/${token}`);
	await expect(page.getByText(/Ainda não foi paga/)).toBeVisible();

	await payReference(request, token);
	await page.reload();
	await expect(page.getByText("Em preparação")).toBeVisible();
	await expect(page.getByText(/Ainda não foi paga/)).toHaveCount(0);
});

test("an article that left the Loja can't be ordered from an old cart", async ({ page }) => {
	const scarf = seedArticle("Cachecol", "12.00");
	await page.goto("/loja");
	await addToCart(page, scarf);
	sql(`UPDATE equipment_items SET in_shop = FALSE WHERE id = '${scarf.id}'`);

	await page.reload();
	await expect(page.getByText("Já não está à venda")).toBeVisible();
	await expect(page.getByRole("button", { name: "Continuar para o pagamento" })).toBeDisabled();
	await page.getByRole("button", { name: /^Retirar/ }).click();
	await expect(page.getByText("O seu carrinho está vazio.")).toBeVisible();
});
