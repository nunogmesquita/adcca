import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "@/api/http";
import { fetchShopArticle, MAX_UNITS, type ShopArticle } from "@/api/shop";
import { QuantityStepper } from "@/components/form";
import {
	BackLink,
	Button,
	ButtonLink,
	ChipGroup,
	EmptyState,
	LoadError,
	LoadingState,
} from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { roomFor } from "./cart";
import { ArticleImage } from "./components/ArticleImage";
import { ShopPageFrame } from "./components/ShopPageFrame";
import { useCart } from "./useCart";

/** /loja/:id, one article to pick a size and a quantity of. */
export function ShopArticlePage() {
	const { id = "" } = useParams();
	const { status, data: article, error, reload } = useAsync(() => fetchShopArticle(id), [id]);
	const gone = error instanceof ApiError && (error.status === 404 || error.status === 400);
	usePageMeta({
		title: article?.name ?? t("shop.title"),
		description: article?.description ?? undefined,
		noindex: gone,
	});

	return (
		<ShopPageFrame>
			<BackLink to="/loja">{t("shop.title")}</BackLink>
			{status === "loading" && <LoadingState rows={6} className="mt-3" />}
			{status === "error" && !gone && <LoadError onRetry={reload} className="mt-3" />}
			{gone && (
				<EmptyState
					variant="card"
					className="mt-3"
					message={t("shop.article.gone")}
					action={<ButtonLink to="/loja">{t("shop.article.seeOthers")}</ButtonLink>}
				/>
			)}
			{article && <ArticleDetails key={article.id} article={article} />}
		</ShopPageFrame>
	);
}

function ArticleDetails({ article }: Readonly<{ article: ShopArticle }>) {
	const navigate = useNavigate();
	const { cart, add } = useCart();
	const onSale = article.sizes.filter((s) => !s.soldOut);
	const [size, setSize] = useState<string | null>(
		onSale.length === 1 && article.sizes.length === 1 ? (onSale[0]?.size ?? null) : null,
	);
	const [quantity, setQuantity] = useState(1);
	const [sizeMissing, setSizeMissing] = useState(false);
	const room = roomFor(cart, article.id);

	function addToCart() {
		if (article.sizes.length > 0 && !size) return setSizeMissing(true);
		add({ itemId: article.id, size, quantity: Math.min(quantity, room) });
		navigate("/loja/carrinho");
	}

	return (
		<div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
			<ArticleImage
				src={article.imageUrl}
				alt={article.name}
				priority
				className="max-h-[36rem] w-full max-lg:max-h-[60svh]"
			/>
			<div className="flex max-w-[29rem] flex-col gap-5">
				<div>
					<h1 className="text-headline-xl break-words">{article.name}</h1>
					<p className="mt-1.5 text-2xl font-bold text-secondary-ink">{money(article.price)}</p>
				</div>
				{article.description && (
					<p className="whitespace-pre-line text-on-surface-variant">{article.description}</p>
				)}
				{article.soldOut ? (
					<p className="font-semibold">{t("shop.article.soldOut")}</p>
				) : (
					<>
						{article.sizes.length > 0 && (
							<ChipGroup
								legend={t("shop.article.size")}
								name="size"
								wrap
								options={article.sizes.map((s) => ({
									value: s.size,
									label: s.soldOut ? t("shop.article.sizeSoldOut", { size: s.size }) : s.size,
									disabled: s.soldOut,
								}))}
								value={size}
								onChange={(picked) => {
									setSize(picked);
									setSizeMissing(false);
								}}
								error={sizeMissing ? t("shop.article.sizeMissing") : null}
							/>
						)}
						{room > 0 ? (
							<div className="flex items-center justify-between gap-4">
								<span className="text-label">{t("shop.article.quantity")}</span>
								<QuantityStepper
									label={article.name}
									min={1}
									max={room}
									value={Math.min(quantity, room)}
									onChange={setQuantity}
								/>
							</div>
						) : (
							<p className="text-on-surface-variant">
								{t("shop.article.full", { max: String(MAX_UNITS) })}
							</p>
						)}
						{room > 0 ? (
							<Button size="lg" onClick={addToCart}>
								{t("shop.article.add")}
							</Button>
						) : (
							<ButtonLink to="/loja/carrinho" size="lg">
								{t("shop.cart.see")}
							</ButtonLink>
						)}
					</>
				)}
			</div>
		</div>
	);
}
