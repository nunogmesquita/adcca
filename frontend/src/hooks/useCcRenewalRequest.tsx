import { useState } from "react";
import { requestCcRenewal } from "@/api/adminNotifications";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";

/** The athlete whose parent is asked for a new CC. */
export interface CcRenewalTarget {
	athleteId: string;
	athleteName: string;
	/** When the parent was last asked, or null. */
	renewalRequestedAt?: string | null;
}

/**
 * Asks an athlete's parent for a new CC by email, after the admin confirms. The bell and the
 * athlete and guardian pages all use it, so they ask the same way. Render [dialog] once.
 * [onRequested] hears whether the email actually went out (it does not where email is disabled).
 */
export function useCcRenewalRequest(onRequested: (emailSent: boolean) => void | Promise<void>) {
	const [target, setTarget] = useState<CcRenewalTarget | null>(null);
	const [sendingId, setSendingId] = useState<string | null>(null);
	const [notice, setNotice] = useState<{ athleteId: string; message: string } | null>(null);

	async function send(athlete: CcRenewalTarget) {
		setTarget(null);
		setSendingId(athlete.athleteId);
		setNotice(null);
		try {
			const result = await requestCcRenewal(athlete.athleteId);
			if (!result.emailSent) {
				setNotice({
					athleteId: athlete.athleteId,
					message: t("admin.notifications.ccRequestEmailDisabled"),
				});
			}
			await onRequested(result.emailSent);
		} catch (err) {
			setNotice({
				athleteId: athlete.athleteId,
				message: errorMessage(err, t("admin.notifications.ccRequestFailed")),
			});
		}
		setSendingId(null);
	}

	// An email goes to the family, so the admin confirms before it is sent.
	const dialog = (
		<ConfirmDialog
			open={target !== null}
			variant="primary"
			title={t("admin.notifications.ccRequestConfirmTitle")}
			message={
				target?.renewalRequestedAt
					? t("admin.notifications.ccResendConfirmMessage", {
							name: target.athleteName,
							date: formatDate(target.renewalRequestedAt),
						})
					: t("admin.notifications.ccRequestConfirmMessage", { name: target?.athleteName ?? "" })
			}
			confirmLabel={t("admin.notifications.ccRequestConfirm")}
			onConfirm={() => target && void send(target)}
			onCancel={() => setTarget(null)}
		/>
	);

	return { ask: setTarget, sendingId, notice, dialog };
}
