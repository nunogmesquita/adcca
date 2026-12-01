import { useState } from "react";
import { billFeriasEnrollmentAgain } from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { Alert, Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface FeriasBillingGapProps {
	enrollment: FeriasDesportivasEnrollmentResponse;
	onBilled: (enrollment: FeriasDesportivasEnrollmentResponse) => void;
}

/**
 * Shown when billing the booking failed (what it costs differs from what is billed): the admin
 * bills it again, and the family gets the payment details by email.
 */
export function FeriasBillingGap({ enrollment, onBilled }: Readonly<FeriasBillingGapProps>) {
	const [busy, setBusy] = useState(false);
	const [sent, setSent] = useState(false);
	const gap = enrollment.billingToSettle ?? 0;

	if (sent) {
		return <Alert tone="success">{t("admin.feriasDesportivas.billingGap.done")}</Alert>;
	}
	if (gap === 0) return null;

	async function billAgain() {
		setBusy(true);
		try {
			onBilled(await billFeriasEnrollmentAgain(enrollment.id));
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
				<Button variant="outline" size="sm" onClick={billAgain} disabled={busy}>
					{t("admin.feriasDesportivas.billingGap.billAgain")}
				</Button>
			}
		>
			{t("admin.feriasDesportivas.billingGap.message", { amount: money(Math.abs(gap)) })}
		</Alert>
	);
}
