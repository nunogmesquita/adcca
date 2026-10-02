import type { AthleteMatchResponse } from "@/api/client";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface DuplicateMatchDialogProps {
	match: AthleteMatchResponse | null;
	/** Continue into the flow that reuses the existing record (renewal or prefilled new). */
	onContinue: (match: AthleteMatchResponse) => void;
	/** Dismiss the warning and keep filling the new-enrollment form. */
	onDismiss: () => void;
}

/**
 * Shown when the enrollment form detects (CONFIDENT) that the athlete being entered already exists.
 * Three variants:
 * - already enrolled this season -> informational, cannot re-enroll; offer to go back
 * - has a prior enrollment       -> offer to continue as a renewal
 * - exists but never enrolled     -> offer to continue reusing the existing record
 */
export function DuplicateMatchDialog({
	match,
	onContinue,
	onDismiss,
}: Readonly<DuplicateMatchDialogProps>) {
	if (!match) return null;

	const alreadyEnrolled = match.alreadyEnrolledThisSeason;
	const message = alreadyEnrolled
		? t("enrollment.duplicateMatch.alreadyEnrolledMessage")
		: match.hasPriorEnrollment
			? t("enrollment.duplicateMatch.renewalMessage")
			: t("enrollment.duplicateMatch.reuseMessage");

	return (
		<Dialog
			open={match !== null}
			onClose={onDismiss}
			title={t("enrollment.duplicateMatch.title")}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light text-justify">{message}</p>
			<DialogFooter>
				<Button variant="ghost" onClick={onDismiss}>
					{alreadyEnrolled ? t("common.back") : t("enrollment.duplicateMatch.continueNew")}
				</Button>
				{!alreadyEnrolled && (
					<Button onClick={() => onContinue(match)}>
						{t("enrollment.duplicateMatch.continueExisting")}
					</Button>
				)}
			</DialogFooter>
		</Dialog>
	);
}
