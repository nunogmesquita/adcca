import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface EnrollmentDeleteDialogProps {
	enrollment: EnrollmentSubmissionAdmin;
	onConfirm: () => void;
	onCancel: () => void;
}

export function EnrollmentDeleteDialog({
	enrollment,
	onConfirm,
	onCancel,
}: Readonly<EnrollmentDeleteDialogProps>) {
	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.enrollments.deleteDialogTitle")}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light">
				{t("admin.enrollments.deleteConfirm")} <strong>{enrollment.athlete.name}</strong>?
			</p>
			<p className="mt-1 text-xs text-text-light">{t("admin.enrollments.deleteWarning")}</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					{t("common.delete")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
