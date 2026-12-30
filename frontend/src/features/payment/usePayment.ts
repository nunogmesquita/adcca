import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/api/http";
import {
	fetchPayment,
	MBWAY_WAITING,
	PAYMENT_CHANGED,
	type Payment,
	payByMbway,
	payByMultibanco,
} from "@/api/paymentPage";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { checkEvery, type PayerChoices, type PaymentMethod, paymentView } from "./paymentView";

const NOTHING_CHOSEN: PayerChoices = { showing: null, watched: false };

interface Loaded {
	readonly payment: Payment;
	/** The server's clock minus this device's, in ms. */
	readonly clockOffset: number;
}

function received(payment: Payment): Loaded {
	return { payment, clockOffset: Date.parse(payment.now) - Date.now() };
}

/**
 * The state of the payment page for [token]: what to show, and paying. While something may change
 * on its own it asks again, but not with the page hidden; coming back to the page asks at once.
 */
export function usePayment(token: string) {
	const first = useAsync(() => fetchPayment(token).then(received), [token]);
	const [latest, setLatest] = useState<Loaded | null>(null);
	const [choices, setChoices] = useState(NOTHING_CHOSEN);
	const [busy, setBusy] = useState<PaymentMethod | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [, setTick] = useState(0);
	const newest = useRef(0);
	const paying = useRef(false);

	const loaded = latest ?? first.data;
	const now = Date.now() + (loaded?.clockOffset ?? 0);
	const view = loaded ? paymentView(loaded.payment, choices, now) : null;
	const step = view?.step;

	/** Keeps only the answer to the last question, so a slow old one never undoes a newer one. */
	const take = useCallback(async (ask: () => Promise<Payment>) => {
		newest.current += 1;
		const mine = newest.current;
		const payment = await ask();
		if (mine !== newest.current) return;
		setLatest(received(payment));
		if (payment.mbway?.state === "WAITING") setChoices((c) => ({ ...c, watched: true }));
	}, []);

	const check = useCallback(
		// A failed check is not worth a message: the next one comes in seconds. None is made while a
		// request to pay is under way, whose own answer is the one that counts.
		async () => {
			if (!paying.current) await take(() => fetchPayment(token)).catch(() => undefined);
		},
		[take, token],
	);

	const firstPayment = first.data?.payment;
	useEffect(() => {
		if (firstPayment?.mbway?.state === "WAITING") setChoices((c) => ({ ...c, watched: true }));
	}, [firstPayment]);

	const interval = step ? checkEvery(step) : null;
	useEffect(() => {
		if (interval === null) return;
		const timer = setInterval(() => {
			if (!document.hidden) void check();
		}, interval);
		return () => clearInterval(timer);
	}, [interval, check]);

	const ongoing = loaded?.payment.state === "OPEN";
	useEffect(() => {
		if (!ongoing) return;
		const onReturn = () => {
			if (!document.hidden) void check();
		};
		document.addEventListener("visibilitychange", onReturn);
		return () => document.removeEventListener("visibilitychange", onReturn);
	}, [ongoing, check]);

	/** The time to accept a request ended: draws the page again, now past it. */
	const timeUp = useCallback(() => {
		setTick((n) => n + 1);
		void check();
	}, [check]);

	async function pay(method: PaymentMethod, ask: (amount: number) => Promise<Payment>) {
		if (!loaded || paying.current) return;
		paying.current = true;
		setBusy(method);
		setError(null);
		try {
			await take(() => ask(loaded.payment.amount));
			setChoices((c) => ({ ...c, showing: method === "MULTIBANCO" ? "reference" : null }));
		} catch (e) {
			paying.current = false;
			const code = e instanceof ApiError ? e.code : undefined;
			if (code !== MBWAY_WAITING) setError(errorMessage(e, t("payment.failedToAsk")));
			setChoices((c) => ({ ...c, showing: "choices" }));
			// The page showed something old, or the reply got lost after the request went out.
			if (code === MBWAY_WAITING || code === PAYMENT_CHANGED || !(e instanceof ApiError)) {
				await check();
			}
		} finally {
			paying.current = false;
			setBusy(null);
		}
	}

	return {
		status: loaded ? ("ready" as const) : first.status,
		loadError: first.error,
		reload: first.reload,
		payment: loaded?.payment ?? null,
		view,
		clockOffset: loaded?.clockOffset ?? 0,
		busy,
		error,
		check,
		timeUp,
		askMbway: (phone: string) => pay("MBWAY", (amount) => payByMbway(token, phone, amount)),
		showReference: () => {
			if (loaded?.payment.multibanco) {
				setError(null);
				setChoices((c) => ({ ...c, showing: "reference" }));
				return;
			}
			void pay("MULTIBANCO", (amount) => payByMultibanco(token, amount));
		},
		showChoices: () => {
			setError(null);
			setChoices((c) => ({ ...c, showing: "choices" }));
		},
	};
}
