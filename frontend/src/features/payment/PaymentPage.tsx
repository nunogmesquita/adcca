import { type ReactNode, useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router";
import { ApiError } from "@/api/http";
import type { Payment } from "@/api/paymentPage";
import { Alert, ButtonLink, LoadError, LoadingState } from "@/components/ui";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { validatePhone } from "@/utils/validation";
import { PaymentLayout } from "./PaymentLayout";
import {
	ChooseStep,
	ClosedStep,
	ConfirmingStep,
	FailedStep,
	PaidStep,
	ReferenceStep,
	WaitingStep,
} from "./PaymentSteps";
import type { PaymentView } from "./paymentView";
import { usePayment } from "./usePayment";

/** What the Loja hands over, so the buyer doesn't type it twice. Never in the address. */
export interface PaymentLocationState {
	readonly phone?: string;
	readonly email?: string;
}

/** /pagar/:token, the one page where everything is paid: invoices, Férias and the Loja. */
export function PaymentPage() {
	const { token = "" } = useParams();
	usePageMeta({ title: t("payment.pageTitle"), noindex: true });
	// A new token is a new payment: nothing of the last one stays.
	return <PaymentOf key={token} token={token} />;
}

function PaymentOf({ token }: Readonly<{ token: string }>) {
	const handedOver = (useLocation().state ?? {}) as PaymentLocationState;
	const email = handedOver.email ?? null;
	const [phone, setPhone] = useState(handedOver.phone ?? "");
	const [asked, setAsked] = useState<string | null>(null);
	const page = usePayment(token);
	const { payment, view } = page;

	if (!payment || !view) {
		return (
			<PaymentLayout>
				{page.status === "loading" ? (
					<LoadingState />
				) : (
					<NothingToPay error={page.loadError} onRetry={page.reload} />
				)}
			</PaymentLayout>
		);
	}

	function askMbway() {
		setAsked(phone);
		void page.askMbway(phone);
	}

	function step(shown: Payment, current: PaymentView): ReactNode {
		switch (current.step) {
			case "choose":
				return (
					<ChooseStep
						amount={shown.amount}
						phone={phone}
						onPhoneChange={setPhone}
						busy={page.busy}
						onMbway={askMbway}
						onMultibanco={page.showReference}
					/>
				);
			case "waiting":
				return (
					<WaitingStep
						attempt={current.attempt}
						phone={asked?.endsWith(current.attempt.phoneEnd ?? "") ? asked : null}
						clockOffset={page.clockOffset}
						busy={page.busy !== null}
						onTimeUp={page.timeUp}
						onCheck={page.check}
						onMultibanco={page.showReference}
					/>
				);
			case "confirming":
				return <ConfirmingStep />;
			case "failed":
				return (
					<FailedStep
						busy={page.busy}
						onAgain={validatePhone(phone) ? askMbway : page.showChoices}
						onMultibanco={page.showReference}
					/>
				);
			case "reference":
				return (
					<ReferenceStep
						payment={shown}
						multibanco={current.multibanco}
						email={email}
						onMbway={page.showChoices}
					/>
				);
			case "paid":
				return <PaidStep payment={shown} token={token} email={email} />;
			case "closed":
				return <ClosedStep payment={shown} />;
		}
	}

	const unavailable = view.step === "choose" && !payment.available;
	return (
		<PaymentLayout payment={payment}>
			<StepTitle step={view.step} />
			{page.error && <Alert>{page.error}</Alert>}
			{unavailable ? <Alert>{t("payment.unavailable")}</Alert> : step(payment, view)}
		</PaymentLayout>
	);
}

/** Takes the focus when the step changes, so a screen reader hears it. */
function StepTitle({ step }: Readonly<{ step: PaymentView["step"] }>) {
	const ref = useRef<HTMLHeadingElement>(null);
	const shown = useRef(step);

	useEffect(() => {
		if (shown.current === step) return;
		shown.current = step;
		ref.current?.focus();
	}, [step]);

	return (
		<h1 ref={ref} tabIndex={-1} className="text-headline-lg outline-none">
			{t(`payment.${step}.title`)}
		</h1>
	);
}

function NothingToPay({ error, onRetry }: Readonly<{ error: unknown; onRetry: () => void }>) {
	if (!(error instanceof ApiError && error.status === 404)) return <LoadError onRetry={onRetry} />;
	return (
		<>
			<h1 className="text-headline-lg">{t("payment.notFound.title")}</h1>
			<p className="text-on-surface-variant">{t("payment.notFound.text")}</p>
			<ButtonLink to="/contactos" variant="outline" size="lg">
				{t("payment.contactClub")}
			</ButtonLink>
		</>
	);
}
