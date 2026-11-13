import { useState } from "react";
import type { CoachKind } from "@/api/coaches";
import { fetchAthleteCoachFamily, linkCoachChild } from "@/api/coachFamily";
import { CheckboxField } from "@/components/form";
import { Alert, ConfirmDialog } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

interface LinkCoachChildDialogProps {
	coach: { id: string; name: string; kind: CoachKind };
	athlete: { id: string; name: string };
	onLinked: () => void;
	onCancel: () => void;
	/** Starts with the discount ticked, e.g. when the parent declared it on the enrolment form. */
	discountChecked?: boolean;
}

/**
 * Confirms that an athlete is a coach's child. The link is only a reference; the discount is a
 * separate choice, offered when it could apply and off unless the admin ticks it (or the caller
 * starts it ticked).
 */
export function LinkCoachChildDialog({
	coach,
	athlete,
	onLinked,
	onCancel,
	discountChecked = false,
}: Readonly<LinkCoachChildDialogProps>) {
	const family = useAsync(() => fetchAthleteCoachFamily(athlete.id), [athlete.id]);
	const [applyDiscount, setApplyDiscount] = useState(discountChecked);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const offerDiscount = coach.kind === "COACH" && family.data?.discountApplies === false;

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			await linkCoachChild(coach.id, athlete.id, offerDiscount && applyDiscount);
			onLinked();
		} catch (e) {
			setError(e instanceof Error ? e.message : t("admin.coachFamily.error"));
			setSaving(false);
		}
	}

	return (
		<ConfirmDialog
			open
			title={t("admin.coachFamily.linkTitle")}
			message={t("admin.coachFamily.linkMessage", { athlete: athlete.name, coach: coach.name })}
			confirmLabel={t("admin.coachFamily.linkBtn")}
			variant="primary"
			loading={saving}
			loadingText={t("common.saving")}
			onConfirm={handleConfirm}
			onCancel={onCancel}
		>
			{offerDiscount && (
				<div className="space-y-1">
					<CheckboxField
						label={t("admin.coachFamily.applyDiscount")}
						checked={applyDiscount}
						editing
						onChange={setApplyDiscount}
					/>
					<p className="text-xs text-on-surface-variant">{t("admin.coachFamily.discountNote")}</p>
				</div>
			)}
			{error && <Alert>{error}</Alert>}
		</ConfirmDialog>
	);
}
