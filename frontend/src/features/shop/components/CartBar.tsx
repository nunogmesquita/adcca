import { ButtonLink } from "@/components/ui";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface CartBarProps {
	readonly units: number;
	readonly total: number;
}

/** What is in the cart, at the foot of the screen while the articles scroll. */
export function CartBar({ units, total }: CartBarProps) {
	return (
		<section
			aria-label={t("shop.cart.label")}
			className="sticky bottom-0 z-40 bg-navy pb-[env(safe-area-inset-bottom)] text-white"
		>
			<div className="container flex items-center justify-between gap-4 py-3">
				<p className="min-w-0">
					<strong className="block">
						{t(units === 1 ? "shop.cart.unit" : "shop.cart.units", { count: String(units) })}
					</strong>
					<span className="text-body-sm text-white/80">{money(total)}</span>
				</p>
				<ButtonLink to="/loja/carrinho">{t("shop.cart.see")}</ButtonLink>
			</div>
		</section>
	);
}
