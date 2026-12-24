import { QuantityStepper } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { type Cart, cartTotal, type PricedLine, roomFor } from "../cart";
import { ArticleImage } from "./ArticleImage";

interface CartLinesProps {
	readonly cart: Cart;
	readonly lines: readonly PricedLine[];
	readonly onQuantity: (itemId: string, size: string | null, quantity: number) => void;
	readonly onRemove: (itemId: string, size: string | null) => void;
}

/** What is in the cart, line by line, and the total of what can be bought. */
export function CartLines({ cart, lines, onQuantity, onRemove }: CartLinesProps) {
	return (
		<>
			<ul>
				{lines.map((line) => (
					<CartRow
						key={`${line.itemId}-${line.size}`}
						line={line}
						room={roomFor(cart, line.itemId)}
						onQuantity={onQuantity}
						onRemove={onRemove}
					/>
				))}
			</ul>
			<p className="mt-4 flex justify-between gap-4 text-lg font-bold">
				<span>{t("shop.cart.total")}</span>
				<span className="whitespace-nowrap">{money(cartTotal(lines))}</span>
			</p>
		</>
	);
}

interface CartRowProps extends Pick<CartLinesProps, "onQuantity" | "onRemove"> {
	readonly line: PricedLine;
	/** How many more units of the article fit in the order. */
	readonly room: number;
}

function CartRow({ line, room, onQuantity, onRemove }: CartRowProps) {
	const { article, itemId, size, quantity, onSale } = line;
	const name = article?.name ?? t("shop.cart.goneArticle");
	const fullName = size ? `${name}, ${size}` : name;
	return (
		<li className="flex gap-3 border-b border-border py-3">
			<ArticleImage
				src={article?.imageUrl ?? null}
				className={`w-18 shrink-0 self-start ${onSale ? "" : "opacity-45"}`}
			/>
			<div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1">
				<div className="min-w-0">
					<p className="font-bold break-words">{name}</p>
					<p className="text-body-sm text-text-muted">{size ?? t("shop.oneSize")}</p>
					<Button
						variant="linkMuted"
						className="min-h-11 pointer-coarse:-ml-1"
						aria-label={t("shop.cart.removeLabel", { name: fullName })}
						onClick={() => onRemove(itemId, size)}
					>
						{t("shop.cart.remove")}
					</Button>
				</div>
				{article && onSale ? (
					<div className="ml-auto flex flex-col items-end gap-1.5">
						<span className="font-semibold whitespace-nowrap">
							{money((Math.round(article.price * 100) * quantity) / 100)}
						</span>
						<QuantityStepper
							label={fullName}
							min={1}
							max={quantity + room}
							value={quantity}
							onChange={(next) => onQuantity(itemId, size, next)}
						/>
					</div>
				) : (
					<p className="text-body-sm font-semibold text-status-danger-text">
						{t("shop.cart.notOnSale")}
					</p>
				)}
			</div>
		</li>
	);
}
