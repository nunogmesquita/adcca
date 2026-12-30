import { useState } from "react";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { ConfirmDialog } from "./ConfirmDialog";
import { FormDialog, type FormDialogProps } from "./FormDialog";
import { showSuccess } from "./SuccessToast";

export interface EditDialogProps
	extends Omit<FormDialogProps, "onSubmit" | "submittingLabel" | "noValidate" | "readOnly"> {
	/** True once a field differs from what was loaded; closing then asks before discarding. */
	dirty: boolean;
	/** Asks something about the change first; resolve false to go back to the form. */
	beforeSave?: () => Promise<boolean>;
	/** Saves the form. The dialog then confirms with the success toast and closes. */
	onSave: () => Promise<unknown>;
}

/**
 * Edits one section of a record: Cancelar then Guardar. Closing with unsaved changes (Cancelar, Esc,
 * a tap outside) asks first. On a read-only page it only shows the record.
 */
export function EditDialog({
	dirty,
	beforeSave,
	onSave,
	onClose,
	...dialog
}: Readonly<EditDialogProps>) {
	const readOnly = useReadOnly();
	const [confirmingDiscard, setConfirmingDiscard] = useState(false);

	async function save() {
		if (beforeSave && !(await beforeSave())) return;
		await onSave();
		showSuccess();
		onClose();
	}

	return (
		<>
			<FormDialog
				{...dialog}
				noValidate
				readOnly={readOnly}
				onSubmit={save}
				onClose={() => (dirty && !readOnly ? setConfirmingDiscard(true) : onClose())}
			/>
			<ConfirmDialog
				open={confirmingDiscard}
				title={t("common.discard.title")}
				message={t("common.discard.message")}
				confirmLabel={t("common.discard.confirm")}
				cancelLabel={t("common.discard.keepEditing")}
				onConfirm={() => {
					setConfirmingDiscard(false);
					onClose();
				}}
				onCancel={() => setConfirmingDiscard(false)}
			/>
		</>
	);
}
