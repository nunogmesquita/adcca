import { fetchShopArticles } from "@/api/shop";
import {
	ButtonLink,
	EmptyState,
	LoadError,
	LoadingState,
	PageHero,
	Section,
} from "@/components/ui";
import { ScarfBand } from "@/components/ui/Scarf";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { cartTotal, countUnits, priceCart } from "./cart";
import { CartBar } from "./components/CartBar";
import { ProductCard } from "./components/ProductCard";
import { useCart } from "./useCart";

/** /loja: what the club sells to anyone. */
export function ShopPage() {
	usePageMeta({ title: t("shop.title"), description: t("shop.subtitle") });
	const { status, data: articles, reload } = useAsync(fetchShopArticles, []);
	const { cart } = useCart();

	return (
		<>
			<PageHero title={t("shop.title")} subtitle={t("shop.subtitle")} height="short" />
			<ScarfBand text={t("shop.chant")} />
			<Section spacing="md">
				{status === "loading" && <LoadingState rows={6} />}
				{status === "error" && <LoadError onRetry={reload} />}
				{articles?.length === 0 && (
					<EmptyState
						variant="card"
						message={t("shop.empty")}
						action={<ButtonLink to="/">{t("shop.backHome")}</ButtonLink>}
					/>
				)}
				{articles && articles.length > 0 && (
					<ul className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] md:gap-6">
						{articles.map((article) => (
							<li key={article.id}>
								<ProductCard article={article} />
							</li>
						))}
					</ul>
				)}
			</Section>
			{articles && cart.length > 0 && (
				<CartBar units={countUnits(cart)} total={cartTotal(priceCart(cart, articles))} />
			)}
		</>
	);
}
