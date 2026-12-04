import type { AthleteMatchResponse } from "@/api/client";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";

interface DuplicateMatchDialogProps {
	match: AthleteMatchResponse | null;
	/** The child's gender as typed in the form ("M", "F", or empty), so the text agrees with it. */
	gender?: string;
	/** Continue into the flow that reuses the existing record (renewal or prefilled new). */
	onContinue: (match: AthleteMatchResponse) => void;
	/** Dismiss the warning and keep filling the new-enrollment form. */
	onDismiss: () => void;
}

/**
 * Shown when the enrollment form detects that the athlete being entered already exists.
 * Three variants:
 * - already enrolled this season -> informational, cannot re-enroll; offer to go back
 * - has a prior enrollment       -> offer to continue as a renewal
 * - exists but never enrolled     -> offer to continue reusing the existing record
 */
export function DuplicateMatchDialog({
	match,
	gender = "",
	onContinue,
	onDismiss,
}: Readonly<DuplicateMatchDialogProps>) {
	if (!match) return null;

	const g = genderKey(gender);
	const alreadyEnrolled = match.alreadyEnrolledThisSeason;
	const message = alreadyEnrolled
		? t(`enrollment.duplicateMatch.${g}.alreadyEnrolledMessage`)
		: match.hasPriorEnrollment
			? t(`enrollment.duplicateMatch.${g}.renewalMessage`)
			: t(`enrollment.duplicateMatch.${g}.reuseMessage`);

	return (
		<Dialog
			open={match !== null}
			onClose={onDismiss}
			title={t(`enrollment.duplicateMatch.${g}.title`)}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-muted">{message}</p>
			<DialogFooter equal={!alreadyEnrolled}>
				<Button variant="outline" onClick={onDismiss}>
					{alreadyEnrolled ? t("common.back") : t(`enrollment.duplicateMatch.${g}.continueNew`)}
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
