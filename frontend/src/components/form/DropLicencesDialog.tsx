import { ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";

interface DropLicencesDialogProps {
	open: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}

/** Asks before Futsal is taken off a coach, which deletes their TPTD and UEFA data on save. */
export function DropLicencesDialog({
	open,
	onConfirm,
	onCancel,
}: Readonly<DropLicencesDialogProps>) {
	return (
		<ConfirmDialog
			open={open}
			title={t("coach.license.drop.title")}
			message={t("coach.license.drop.message")}
			confirmLabel={t("coach.license.drop.confirm")}
			onConfirm={onConfirm}
			onCancel={onCancel}
		/>
	);
}
