import type { PublicShopOrder } from "@/api/shop";
import { t } from "@/i18n";
import { formatDateTime } from "@/utils/dateUtils";

interface ProgressStep {
	readonly key: string;
	readonly title: string;
	readonly detail: string | null;
	readonly done: boolean;
}

/** How far a paid order is, from the payment to the pick-up. */
export function OrderProgress({ order }: Readonly<{ order: PublicShopOrder }>) {
	const steps = progressOf(order);
	const current = steps.findLastIndex((step) => step.done);
	return (
		<ol aria-label={t("shop.order.progress")} className="flex flex-col gap-4.5">
			{steps.map((step, i) => (
				<li
					key={step.key}
					aria-current={i === current ? "step" : undefined}
					className="flex gap-3.5"
				>
					<span
						aria-hidden="true"
						className={`mt-1.5 h-3.5 w-3.5 shrink-0 ${step.done ? "bg-primary" : "bg-outline"}`}
					/>
					<div className={step.done ? "" : "text-text-muted"}>
						<p className="font-bold">
							{step.title}
							{!step.done && <span className="sr-only">, {t("shop.order.stillToCome")}</span>}
						</p>
						{step.detail && <p className="text-body-sm">{step.detail}</p>}
					</div>
				</li>
			))}
		</ol>
	);
}

function progressOf(order: PublicShopOrder): ProgressStep[] {
	const collected = order.status === "COMPLETED";
	const partly = order.status === "PARTIALLY_DELIVERED";
	const ready = collected || partly || order.pickupEmailSentAt !== null;
	const preparing = ready || order.status === "AWAITING";
	return [
		{
			key: "paid",
			title: t("shop.order.steps.paid"),
			detail: formatDateTime(order.paidAt),
			done: true,
		},
		{
			key: "preparing",
			title: t("shop.order.steps.preparing"),
			detail: t("shop.order.steps.preparingDetail"),
			done: preparing,
		},
		{
			key: "ready",
			title: t("shop.order.steps.ready"),
			detail: readyDetail(order, ready),
			done: ready,
		},
		{
			key: "collected",
			title: t(partly ? "shop.order.steps.partly" : "shop.order.steps.collected"),
			detail: t(partly ? "shop.order.steps.partlyDetail" : "shop.order.steps.collectedDetail"),
			done: collected || partly,
		},
	];
}

/** When the buyer was told or, until then, how they will be. Handed over without telling: nothing to say. */
function readyDetail(
	{ pickupEmailSentAt, emailHint }: PublicShopOrder,
	ready: boolean,
): string | null {
	if (pickupEmailSentAt) {
		return t("shop.order.steps.readySince", { when: formatDateTime(pickupEmailSentAt) });
	}
	if (ready) return null;
	return emailHint
		? t("shop.order.steps.readyTell", { email: emailHint })
		: t("shop.order.steps.readyTellEmail");
}
