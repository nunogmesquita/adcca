import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "@/api/http";
import {
	CART_CHANGED,
	fetchShopArticles,
	type NewShopOrder,
	placeShopOrder,
	type ShopArticle,
} from "@/api/shop";
import { Alert, BackLink, ButtonLink, EmptyState, LoadError, LoadingState } from "@/components/ui";
import type { PaymentLocationState } from "@/features/payment/PaymentPage";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { type Cart, cartTotal, changedPrices, priceCart } from "./cart";
import { type Buyer, BuyerForm } from "./components/BuyerForm";
import { CartLines } from "./components/CartLines";
import { ShopPageFrame } from "./components/ShopPageFrame";
import { useCart } from "./useCart";

/** /loja/carrinho: what is being bought, by whom, and on to the payment. */
export function CartPage() {
	usePageMeta({ title: t("shop.cart.title"), noindex: true });
	const { cart } = useCart();
	const { status, data: articles, reload } = useAsync(fetchShopArticles, []);

	return (
		<ShopPageFrame>
			<BackLink to="/loja">{t("shop.cart.keepBuying")}</BackLink>
			<h1 className="text-headline-xl mt-1">{t("shop.cart.title")}</h1>
			{cart.length === 0 && (
				<EmptyState
					variant="card"
					className="mt-7"
					message={t("shop.cart.empty")}
					action={<ButtonLink to="/loja">{t("shop.cart.seeArticles")}</ButtonLink>}
				/>
			)}
			{cart.length > 0 && status === "loading" && <LoadingState rows={5} className="mt-7" />}
			{cart.length > 0 && status === "error" && <LoadError onRetry={reload} className="mt-7" />}
			{cart.length > 0 && articles && <Checkout cart={cart} loaded={articles} />}
		</ShopPageFrame>
	);
}

function Checkout({ cart, loaded }: Readonly<{ cart: Cart; loaded: ShopArticle[] }>) {
	const navigate = useNavigate();
	const { setQuantity, remove, clear } = useCart();
	const requestIdFor = useRequestId();
	const [articles, setArticles] = useState(loaded);
	const [buyer, setBuyer] = useState<Buyer>({ name: "", email: "", phone: "" });
	const [submitting, setSubmitting] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);

	const lines = priceCart(cart, articles);
	const total = cartTotal(lines);
	const notOnSale = lines.filter((line) => !line.onSale);

	async function placeOrder() {
		setSubmitting(true);
		setProblem(null);
		const order = {
			name: buyer.name.trim(),
			email: buyer.email.trim(),
			phone: buyer.phone,
			lines: cart.map(({ itemId, size, quantity }) => ({ itemId, size, quantity })),
			expectedTotal: total,
		};
		try {
			const { token } = await placeShopOrder({
				...order,
				clientRequestId: requestIdFor(order),
			});
			const state: PaymentLocationState = { phone: order.phone, email: order.email };
			// In place of the cart, which is now empty: going back leads to the articles.
			navigate(`/pagar/${token}`, { replace: true, state });
			clear();
		} catch (e) {
			setProblem(await explain(e));
			setSubmitting(false);
		}
	}

	/** What went wrong, after loading the articles again when they are what changed. */
	async function explain(e: unknown): Promise<string> {
		const message = errorMessage(e, t("shop.cart.failed"));
		if (!(e instanceof ApiError && e.code === CART_CHANGED)) return message;
		const current = await fetchShopArticles().catch(() => null);
		if (!current) return message;
		setArticles(current);
		const names = changedPrices(cart, articles, current);
		if (names.length === 0) return message;
		return t("shop.cart.priceChanged", {
			names: names.join(", "),
			total: money(cartTotal(priceCart(cart, current))),
		});
	}

	return (
		<div className="mt-7 grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-18">
			<section aria-labelledby="cart-articles">
				<h2 id="cart-articles" className="text-headline-sm mb-1.5">
					{t("shop.cart.articles")}
				</h2>
				<CartLines cart={cart} lines={lines} onQuantity={setQuantity} onRemove={remove} />
			</section>
			<section aria-labelledby="cart-buyer" className="lg:max-w-[27.5rem]">
				<h2 id="cart-buyer" className="text-headline-sm mb-3.5">
					{t("shop.buyer.title")}
				</h2>
				{problem && <Alert className="mb-4">{problem}</Alert>}
				{notOnSale.length > 0 && !problem && (
					<Alert tone="warning" className="mb-4">
						{t("shop.cart.removeToContinue")}
					</Alert>
				)}
				<BuyerForm
					value={buyer}
					onChange={setBuyer}
					onSubmit={placeOrder}
					submitting={submitting}
					blocked={notOnSale.length > 0}
				/>
			</section>
		</div>
	);
}

/**
 * The id of an order request: the same for the same order, so trying again after a lost reply
 * doesn't make a second one, and a new one as soon as anything in it changes.
 */
function useRequestId(): (order: Omit<NewShopOrder, "clientRequestId">) => string {
	const last = useRef<{ order: string; id: string } | null>(null);
	return (order) => {
		const content = JSON.stringify(order);
		if (last.current?.order !== content) {
			last.current = { order: content, id: crypto.randomUUID() };
		}
		return last.current.id;
	};
}
