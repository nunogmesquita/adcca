import { useState } from "react";
import { answerFeriasOffer, type PortalFeriasOffer } from "@/api/parentPortal";
import { CheckboxField } from "@/components/form";
import { Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { formatDateTime, formatDayShort } from "@/utils/dateUtils";

interface FeriasOfferPanelProps {
	childName: string;
	offer: PortalFeriasOffer;
	/** Called once answered, to show the bookings as they are now. */
	onAnswered: () => void;
}

/**
 * A place offered from the Férias waiting list: the parent keeps the days they want (all ticked to
 * start with) and answers; the days left unticked leave the waiting list. The places are held
 * until the deadline.
 */
export function FeriasOfferPanel({
	childName,
	offer,
	onAnswered,
}: Readonly<FeriasOfferPanelProps>) {
	const [accepted, setAccepted] = useState<string[]>(offer.days);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Refusing every day can't be undone (the days leave the waiting list): asked first.
	const [confirmingRefusal, setConfirmingRefusal] = useState(false);

	async function answer() {
		setConfirmingRefusal(false);
		setSending(true);
		setError(null);
		try {
			await answerFeriasOffer(offer.id, accepted);
			onAnswered();
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		} finally {
			setSending(false);
		}
	}

	return (
		<section className="border-l-4 border-primary bg-surface p-4">
			<h2 className="text-sm font-semibold text-on-surface">
				{t("parent.camps.offerTitle", { child: childName })}
			</h2>
			<p className="mt-1 text-sm text-text-muted">
				{t("parent.camps.offerDeadline", { deadline: formatDateTime(offer.expiresAt) })}
			</p>
			<div className="mt-3 space-y-1">
				{offer.days.map((day) => (
					<CheckboxField
						key={day}
						label={formatDayShort(day)}
						checked={accepted.includes(day)}
						onChange={(on) =>
							setAccepted((prev) => (on ? [...prev, day].sort() : prev.filter((d) => d !== day)))
						}
					/>
				))}
			</div>
			<p className="mt-2 text-xs text-text-muted">{t("parent.camps.offerHint")}</p>
			{error && (
				<p role="alert" className="mt-2 text-sm text-status-danger-text">
					{error}
				</p>
			)}
			<Button
				className="mt-3"
				size="sm"
				onClick={accepted.length > 0 ? answer : () => setConfirmingRefusal(true)}
				loading={sending}
			>
				{accepted.length > 0
					? t("parent.camps.offerAccept", { count: String(accepted.length) })
					: t("parent.camps.offerRefuseAll")}
			</Button>
			{confirmingRefusal && (
				<ConfirmDialog
					open
					title={t("parent.camps.offerRefuseTitle")}
					message={t("parent.camps.offerRefuseMessage")}
					confirmLabel={t("parent.camps.offerRefuseAll")}
					variant="danger"
					onConfirm={answer}
					onCancel={() => setConfirmingRefusal(false)}
				/>
			)}
		</section>
	);
}
