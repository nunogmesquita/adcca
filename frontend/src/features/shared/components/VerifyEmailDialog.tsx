import { Dialog } from "@/components/ui";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { t } from "@/i18n";

interface VerifyEmailDialogProps {
	open: boolean;
	/** The form's parent email: the only one the server accepts for the sign-up. */
	email: string;
	onVerified: () => void;
	onClose: () => void;
}

/**
 * Last step of the public sign-up forms: the parent confirms the form's email with an emailed code
 * before the submission is sent. The form's draft stays in the session meanwhile.
 */
export function VerifyEmailDialog({
	open,
	email,
	onVerified,
	onClose,
}: Readonly<VerifyEmailDialogProps>) {
	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={t("enrollment.verification.dialogTitle")}
			description={t("enrollment.verification.dialogDescription")}
		>
			<ParentVerificationGate
				fixedEmail={email}
				loadAthletes={false}
				onVerified={() => onVerified()}
			/>
		</Dialog>
	);
}
