import type { CoachKind } from "@/api/coaches";
import { linkCoachChild } from "@/api/coachFamily";
import { Alert, ConfirmDialog } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";

/** The coach and the athlete about to be linked. */
export interface NewCoachChild {
	readonly coach: { readonly id: string; readonly name: string; readonly kind: CoachKind };
	readonly athlete: { readonly id: string; readonly name: string; readonly gender: string };
}

interface LinkCoachChildDialogProps extends NewCoachChild {
	onLinked: () => void;
	onCancel: () => void;
}

/**
 * Confirms that an athlete is a coach's child. With a coach (not a monitor or staff), the link is
 * what gives the guardian the coach-child discount, so the dialog says so.
 */
export function LinkCoachChildDialog({
	coach,
	athlete,
	onLinked,
	onCancel,
}: Readonly<LinkCoachChildDialogProps>) {
	const linking = useAction(t("admin.coachFamily.error"));

	const handleConfirm = () =>
		linking.run(async () => {
			await linkCoachChild(coach.id, athlete.id);
			onLinked();
		});

	return (
		<ConfirmDialog
			open
			title={t("admin.coachFamily.linkTitle")}
			message={t(`gendered.${genderKey(athlete.gender)}.coachChildLinkMessage`, {
				athlete: athlete.name,
				coach: coach.name,
			})}
			confirmLabel={t("admin.coachFamily.linkBtn")}
			variant="primary"
			loading={linking.busy}
			loadingText={t("common.saving")}
			onConfirm={handleConfirm}
			onCancel={onCancel}
		>
			{coach.kind === "COACH" && (
				<p className="text-xs text-on-surface-variant">{t("admin.coachFamily.discountNote")}</p>
			)}
			{linking.error && <Alert>{linking.error}</Alert>}
		</ConfirmDialog>
	);
}
