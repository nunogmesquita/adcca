import type { MbwayAttempt, MultibancoReference, Payment } from "@/api/paymentPage";

export type PaymentMethod = "MBWAY" | "MULTIBANCO";

/** The one thing the payment page shows at a time. */
export type PaymentView =
	| { readonly step: "choose" }
	/** A request is on the phone, with time left to accept it. */
	| { readonly step: "waiting"; readonly attempt: MbwayAttempt }
	/** The time to accept ended, and ifthenpay hasn't said how. */
	| { readonly step: "confirming" }
	| { readonly step: "failed" }
	| { readonly step: "reference"; readonly multibanco: MultibancoReference }
	| { readonly step: "paid" }
	| { readonly step: "closed" };

/** What the payer did on this page, which the server doesn't know. */
export interface PayerChoices {
	/** Asked to see the choices or the reference, whatever else is going on. */
	readonly showing: "choices" | "reference" | null;
	/** This page saw a request waiting, so its end is news. An old one that ended is not. */
	readonly watched: boolean;
}

/** [now] is the server's time, in ms. */
export function paymentView(payment: Payment, choices: PayerChoices, now: number): PaymentView {
	if (payment.state === "PAID") return { step: "paid" };
	if (payment.state === "CLOSED") return { step: "closed" };

	const { mbway, multibanco } = payment;
	if (choices.showing === "reference" && multibanco) return { step: "reference", multibanco };
	if (mbway?.state === "WAITING") {
		return Date.parse(mbway.expiresAt) > now
			? { step: "waiting", attempt: mbway }
			: { step: "confirming" };
	}
	if (choices.showing === "choices") return { step: "choose" };
	if (mbway && choices.watched) return { step: "failed" };
	// A Loja order only has a reference because its buyer asked for one; every invoice has one.
	if (payment.kind === "SHOP" && multibanco) return { step: "reference", multibanco };
	return { step: "choose" };
}

/** How often to ask whether it was paid meanwhile; null when nothing can change on its own. */
export function checkEvery(step: PaymentView["step"]): number | null {
	switch (step) {
		case "waiting":
		case "confirming":
			return 4_000;
		case "reference":
			return 20_000;
		default:
			return null;
	}
}
