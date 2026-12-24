import { useParams } from "react-router";
import { ApiError } from "@/api/http";
import { fetchPublicShopOrder, type PublicShopOrder } from "@/api/shop";
import { Alert, ButtonLink, EmptyState, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { formatDayMonth, lastDayBefore } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { OrderProgress } from "./components/OrderProgress";
import { ShopPageFrame } from "./components/ShopPageFrame";

/** /loja/encomenda/:token, where the buyer follows the order. The link is the only way in. */
export function ShopOrderPage() {
	const { token = "" } = useParams();
	const { status, data, error, reload } = useAsync(() => fetchPublicShopOrder(token), [token]);
	const missing = error instanceof ApiError && error.status === 404;
	usePageMeta({ title: t("shop.order.pageTitle"), noindex: true });

	return (
		<ShopPageFrame>
			{status === "loading" && <LoadingState rows={6} />}
			{status === "error" && !missing && <LoadError onRetry={reload} />}
			{missing && (
				<EmptyState
					variant="card"
					message={t("shop.order.missing")}
					action={<ButtonLink to="/contactos">{t("payment.contactClub")}</ButtonLink>}
				/>
			)}
			{data && (
				<>
					<h1 className="text-headline-xl">
						{t("shop.order.title", { number: data.orderNumber })}
					</h1>
					<div className="mt-6 grid gap-8 md:mt-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-18">
						<OrderState order={data} token={token} />
						<div className="flex flex-col gap-6 lg:max-w-[27.5rem]">
							<OrderLines order={data} />
							<ButtonLink to="/loja" variant="outline" size="lg">
								{t("payment.backToShop")}
							</ButtonLink>
						</div>
					</div>
				</>
			)}
		</ShopPageFrame>
	);
}

function OrderState({ order, token }: Readonly<{ order: PublicShopOrder; token: string }>) {
	if (order.status === "CANCELLED") {
		return (
			<Alert tone="info" className="self-start">
				{t(cancelledText(order))}
			</Alert>
		);
	}
	if (order.paidAt) return <OrderProgress order={order} />;
	if (order.lapsed) {
		return (
			<Alert tone="info" className="self-start">
				{t("shop.order.lapsed")}
			</Alert>
		);
	}
	return (
		<div className="flex flex-col items-start gap-4">
			<p>{t("shop.order.unpaid", { date: formatDayMonth(lastDayBefore(order.payableUntil)) })}</p>
			<ButtonLink to={`/pagar/${token}`} size="lg">
				{t("payment.choose.pay", { amount: money(order.total) })}
			</ButtonLink>
		</div>
	);
}

function cancelledText(order: PublicShopOrder) {
	if (order.paymentStatus === "REFUND_DUE") return "shop.order.cancelledRefundDue";
	if (order.paymentStatus === "REFUNDED") return "shop.order.cancelledRefunded";
	return "shop.order.cancelled";
}

function OrderLines({ order }: Readonly<{ order: PublicShopOrder }>) {
	return (
		<section aria-label={t("shop.cart.articles")} className="border border-outline p-4">
			<ul className="flex flex-col gap-2">
				{order.lines.map((line) => (
					<li key={`${line.name}-${line.size}`} className="flex justify-between gap-4">
						<span className="min-w-0 break-words">
							{line.quantity} × {line.name}
							{line.size && `, ${line.size}`}
							{line.delivered && order.status === "PARTIALLY_DELIVERED" && (
								<span className="text-body-sm block text-text-muted">
									{t("shop.order.lineCollected")}
								</span>
							)}
						</span>
						<span className="whitespace-nowrap">
							{money((Math.round(line.price * 100) * line.quantity) / 100)}
						</span>
					</li>
				))}
			</ul>
			<p className="mt-2.5 flex justify-between gap-4 border-t border-border pt-2.5 font-bold">
				<span>{t("shop.cart.total")}</span>
				<span className="whitespace-nowrap">{money(order.total)}</span>
			</p>
		</section>
	);
}
