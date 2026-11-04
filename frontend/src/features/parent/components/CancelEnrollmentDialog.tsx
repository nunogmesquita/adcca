import { parentCancelEnrollment } from "@/api/client";
import { getParentVerificationToken } from "@/api/parentVerification";
import { Alert, ConfirmDialog, TypedConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { useSaveState } from "./useSaveState";

interface CancelEnrollmentDialogProps {
	enrollmentId: string;
	activity: string;
	childName: string;
	/** Cancelling the only activity archives the child: the parent types the name to confirm. */
	isLast: boolean;
	onClose: () => void;
	onCancelled: () => void;
}

/** Cancels one activity now; the club settles this month's invoice and tells the family by email. */
export function CancelEnrollmentDialog({
	enrollmentId,
	activity,
	childName,
	isLast,
	onClose,
	onCancelled,
}: Readonly<CancelEnrollmentDialogProps>) {
	const save = useSaveState();
	const firstName = childName.split(" ")[0] ?? childName;
	const cancel = async () => {
		const ok = await save.run(() =>
			parentCancelEnrollment(enrollmentId, getParentVerificationToken() ?? ""),
		);
		if (ok) onCancelled();
	};

	if (isLast) {
		return (
			<TypedConfirmDialog
				title={t("parent.cancel.lastTitle", { activity })}
				confirmText={firstName}
				confirmLabel={t("parent.cancel.confirm")}
				loading={save.busy}
				error={save.error}
				onConfirm={() => void cancel()}
				onCancel={onClose}
			>
				<p className="font-semibold">{t("parent.cancel.lastText", { name: firstName })}</p>
				<ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
					<li>{t("parent.cancel.lastLeaves")}</li>
					<li>{t("parent.cancel.lastBilling")}</li>
					<li>{t("parent.cancel.lastBack")}</li>
				</ul>
			</TypedConfirmDialog>
		);
	}
	return (
		<ConfirmDialog
			open
			title={t("parent.cancel.title", { activity })}
			message={t("parent.cancel.text", { name: firstName, activity })}
			confirmLabel={t("parent.cancel.confirm")}
			cancelLabel={t("parent.cancel.keep")}
			variant="danger"
			loading={save.busy}
			onConfirm={() => void cancel()}
			onCancel={onClose}
		>
			{save.error && <Alert>{save.error}</Alert>}
		</ConfirmDialog>
	);
}
