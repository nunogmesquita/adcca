import { type FormEvent, useState } from "react";
import type { MbwayAttempt, MultibancoReference, Payment } from "@/api/paymentPage";
import { type ChoiceCardOption, ChoiceCards, FormField } from "@/components/form";
import { Button, ButtonLink } from "@/components/ui";
import { CopyList } from "@/components/ui/CopyList";
import { t } from "@/i18n";
import { formatDayMonth, lastDayBefore } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { normalizePhone, validatePhone } from "@/utils/validation";
import { Countdown } from "./Countdown";
import type { PaymentMethod } from "./paymentView";

/** What each step of the payment page says and offers, under its title. */

const METHODS: readonly ChoiceCardOption<PaymentMethod>[] = [
	{ value: "MBWAY", label: "MB WAY", description: t("payment.choose.mbway") },
	{ value: "MULTIBANCO", label: "Multibanco", description: t("payment.choose.multibanco") },
];

interface ChooseStepProps {
	readonly amount: number;
	readonly phone: string;
	readonly onPhoneChange: (phone: string) => void;
	readonly busy: PaymentMethod | null;
	readonly onMbway: () => void;
	readonly onMultibanco: () => void;
}

export function ChooseStep({
	amount,
	phone,
	onPhoneChange,
	busy,
	onMbway,
	onMultibanco,
}: ChooseStepProps) {
	const [method, setMethod] = useState<PaymentMethod>("MBWAY");
	const [tried, setTried] = useState(false);
	const byMbway = method === "MBWAY";

	function submit(event: FormEvent) {
		event.preventDefault();
		if (!byMbway) return onMultibanco();
		setTried(true);
		if (validatePhone(phone)) onMbway();
	}

	return (
		<form noValidate onSubmit={submit} className="flex flex-col gap-5">
			<ChoiceCards
				legend={t("payment.choose.title")}
				hideLegend
				name="payment-method"
				options={METHODS}
				value={method}
				onChange={setMethod}
			/>
			{byMbway && (
				<FormField
					label={t("payment.choose.phone")}
					error={tried && !validatePhone(phone) ? t("payment.choose.phoneInvalid") : null}
				>
					{(control) => (
						<input
							{...control}
							type="tel"
							inputMode="numeric"
							autoComplete="tel-national"
							className="form-input"
							value={phone}
							onChange={(e) => onPhoneChange(normalizePhone(e.target.value))}
						/>
					)}
				</FormField>
			)}
			<Button type="submit" size="lg" disabled={busy !== null}>
				{submitLabel(byMbway, busy !== null, amount)}
			</Button>
		</form>
	);
}

function submitLabel(byMbway: boolean, busy: boolean, amount: number): string {
	if (busy) return t(byMbway ? "payment.choose.asking" : "payment.choose.creating");
	return byMbway
		? t("payment.choose.pay", { amount: money(amount) })
		: t("payment.choose.seeReference");
}

interface WaitingStepProps {
	readonly attempt: MbwayAttempt;
	/** The number asked from this page; not known after opening it again. */
	readonly phone: string | null;
	readonly clockOffset: number;
	readonly busy: boolean;
	readonly onTimeUp: () => void;
	readonly onCheck: () => Promise<unknown>;
	readonly onMultibanco: () => void;
}

export function WaitingStep({
	attempt,
	phone,
	clockOffset,
	busy,
	onTimeUp,
	onCheck,
	onMultibanco,
}: WaitingStepProps) {
	const [checking, setChecking] = useState(false);
	const [checked, setChecked] = useState(false);

	async function check() {
		setChecking(true);
		setChecked(false);
		await onCheck();
		setChecking(false);
		setChecked(true);
	}

	return (
		<>
			<p className="text-on-surface-variant">
				{phone
					? t("payment.waiting.sentTo", { phone: spacedPhone(phone) })
					: t("payment.waiting.sentToEnd", { end: attempt.phoneEnd ?? "" })}
			</p>
			<Countdown until={attempt.expiresAt} clockOffset={clockOffset} onEnd={onTimeUp} />
			<p className="text-on-surface-variant">{t("payment.waiting.onItsOwn")}</p>
			<Button
				variant="outline"
				size="lg"
				loading={checking}
				loadingText={t("payment.waiting.checking")}
				onClick={check}
			>
				{t("payment.waiting.accepted")}
			</Button>
			<p role="status" className="text-body-sm text-on-surface-variant empty:hidden">
				{checked ? t("payment.waiting.notYet") : ""}
			</p>
			<Button variant="link" disabled={busy} onClick={onMultibanco}>
				{t("payment.waiting.multibanco")}
			</Button>
			<p className="text-body-sm text-text-muted">{t("payment.waiting.wrongNumber")}</p>
		</>
	);
}

export function ConfirmingStep() {
	return <p className="text-on-surface-variant">{t("payment.confirming.text")}</p>;
}

interface FailedStepProps {
	readonly busy: PaymentMethod | null;
	readonly onAgain: () => void;
	readonly onMultibanco: () => void;
}

export function FailedStep({ busy, onAgain, onMultibanco }: FailedStepProps) {
	return (
		<>
			<p className="text-on-surface-variant">{t("payment.failed.text")}</p>
			<Button size="lg" disabled={busy !== null} onClick={onAgain}>
				{busy === "MBWAY" ? t("payment.choose.asking") : t("payment.failed.again")}
			</Button>
			<Button variant="outline" size="lg" disabled={busy !== null} onClick={onMultibanco}>
				{busy === "MULTIBANCO" ? t("payment.choose.creating") : t("payment.failed.multibanco")}
			</Button>
		</>
	);
}

interface ReferenceStepProps {
	readonly payment: Payment;
	readonly multibanco: MultibancoReference;
	readonly email: string | null;
	readonly onMbway: () => void;
}

export function ReferenceStep({ payment, multibanco, email, onMbway }: ReferenceStepProps) {
	return (
		<>
			<CopyList
				rows={[
					{ label: t("payment.reference.entity"), value: multibanco.entity },
					{ label: t("payment.reference.reference"), value: multibanco.reference },
					{
						label: t("payment.reference.amount"),
						value: money(multibanco.amount),
						copy: multibanco.amount.toFixed(2).replace(".", ","),
					},
				]}
			/>
			<p className="text-on-surface-variant">
				{t("payment.reference.validUntil", {
					date: formatDayMonth(lastDayBefore(multibanco.expiresAt)),
				})}{" "}
				{referenceNote(payment, email)}
			</p>
			<Button variant="outline" size="lg" onClick={onMbway}>
				{t("payment.reference.mbway")}
			</Button>
		</>
	);
}

function referenceNote(payment: Payment, email: string | null): string {
	if (payment.kind !== "SHOP") return t("payment.reference.sameAsEmail");
	return email ? t("payment.reference.sentTo", { email }) : t("payment.reference.sentByEmail");
}

interface OutcomeStepProps {
	readonly payment: Payment;
	readonly token: string;
}

export function PaidStep({
	payment,
	token,
	email,
}: OutcomeStepProps & { readonly email: string | null }) {
	if (payment.kind !== "SHOP") {
		return (
			<>
				<p className="text-on-surface-variant">{t("payment.paid.receipt")}</p>
				<ButtonLink to="/encarregado" variant="outline" size="lg">
					{t("payment.paid.portal")}
				</ButtonLink>
			</>
		);
	}
	return (
		<>
			<p className="text-on-surface-variant">
				{email ? t("payment.paid.confirmationTo", { email }) : t("payment.paid.confirmation")}
			</p>
			<ButtonLink to={`/loja/encomenda/${token}`} size="lg">
				{t("payment.paid.order")}
			</ButtonLink>
			<ButtonLink to="/loja" variant="outline" size="lg">
				{t("payment.backToShop")}
			</ButtonLink>
		</>
	);
}

export function ClosedStep({ payment }: Readonly<{ payment: Payment }>) {
	const shop = payment.kind === "SHOP";
	return (
		<>
			<p className="text-on-surface-variant">
				{t(shop ? "payment.closed.shop" : "payment.closed.invoice")}
			</p>
			<ButtonLink to={shop ? "/loja" : "/contactos"} variant="outline" size="lg">
				{t(shop ? "payment.backToShop" : "payment.contactClub")}
			</ButtonLink>
		</>
	);
}

/** "912 345 678". */
function spacedPhone(phone: string): string {
	return phone.replace(/(\d{3})(?=\d)/g, "$1 ");
}
