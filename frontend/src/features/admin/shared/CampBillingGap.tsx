import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface CampBillingGapProps<T> {
	enrollmentId: string;
	/** What billing hasn't caught up with: 0 when the place is billed in full. */
	billingToSettle: number | undefined;
	billAgain: (id: string) => Promise<T>;
	onBilled: (enrollment: T) => void;
}

/**
 * Shown on a Férias booking or Colónias place whose billing failed: the admin bills it again, and
 * the family gets the payment details by email.
 */
export function CampBillingGap<T>({
	enrollmentId,
	billingToSettle,
	billAgain,
	onBilled,
}: Readonly<CampBillingGapProps<T>>) {
	const [busy, setBusy] = useState(false);
	const [sent, setSent] = useState(false);
	const gap = billingToSettle ?? 0;

	if (sent) {
		return <Alert tone="success">{t("admin.campBillingGap.done")}</Alert>;
	}
	if (gap === 0) return null;

	async function bill() {
		setBusy(true);
		try {
			onBilled(await billAgain(enrollmentId));
			setSent(true);
		} catch (err) {
			reportRequestFailure(err);
		} finally {
			setBusy(false);
		}
	}

	return (
		<Alert
			tone="warning"
			action={
				<Button variant="outline" size="sm" onClick={bill} disabled={busy}>
					{t("admin.campBillingGap.billAgain")}
				</Button>
			}
		>
			{t("admin.campBillingGap.message", { amount: money(Math.abs(gap)) })}
		</Alert>
	);
}
