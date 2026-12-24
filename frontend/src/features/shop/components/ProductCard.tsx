import { Link } from "react-router";
import type { ShopArticle } from "@/api/shop";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { ArticleImage } from "./ArticleImage";

/** An article in the Loja's list: the whole card opens it. */
export function ProductCard({ article }: Readonly<{ article: ShopArticle }>) {
	const { soldOut } = article;
	return (
		<Link
			to={`/loja/${article.id}`}
			className="group flex h-full flex-col border border-outline bg-surface transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<ArticleImage src={article.imageUrl} className={soldOut ? "opacity-45" : ""} />
			<span className="flex flex-col gap-0.5 px-3 pt-3 pb-4 md:px-4">
				<span className="text-lg leading-snug font-bold break-words group-hover:text-primary">
					{article.name}
				</span>
				<span className={`font-semibold ${soldOut ? "text-text-muted" : "text-secondary-ink"}`}>
					{money(article.price)}
				</span>
				<span className="text-body-sm text-text-muted">{sizesText(article)}</span>
			</span>
		</Link>
	);
}

function sizesText({ soldOut, sizes }: ShopArticle): string {
	if (soldOut) return t("shop.soldOut");
	const first = sizes[0]?.size;
	const last = sizes.at(-1)?.size;
	if (!first || !last) return t("shop.oneSize");
	if (first === last) return t("shop.size", { size: first });
	return t("shop.sizeRange", { first, last });
}
