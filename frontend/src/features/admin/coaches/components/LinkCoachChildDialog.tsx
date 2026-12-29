import { useState } from "react";
import type { CoachKind } from "@/api/coaches";
import { linkCoachChild } from "@/api/coachFamily";
import { Alert, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";

interface LinkCoachChildDialogProps {
	coach: { id: string; name: string; kind: CoachKind };
	athlete: { id: string; name: string; gender: string };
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
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			await linkCoachChild(coach.id, athlete.id);
			onLinked();
		} catch (e) {
			setError(errorMessage(e, t("admin.coachFamily.error")));
			setSaving(false);
		}
	}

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
			loading={saving}
			loadingText={t("common.saving")}
			onConfirm={handleConfirm}
			onCancel={onCancel}
		>
			{coach.kind === "COACH" && (
				<p className="text-xs text-on-surface-variant">{t("admin.coachFamily.discountNote")}</p>
			)}
			{error && <Alert>{error}</Alert>}
		</ConfirmDialog>
	);
}
