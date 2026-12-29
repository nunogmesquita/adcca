import { type FormEvent, type ReactNode, useState } from "react";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog, DialogFooter } from "./Dialog";
import { showSuccess } from "./SuccessToast";

export interface EditDialogProps {
	open: boolean;
	/** "Editar dados pessoais" and the like. */
	title: string;
	description?: string;
	/** True once a field differs from what was loaded; closing then asks before discarding. */
	dirty: boolean;
	/**
	 * Saves the form. Resolve true when it worked: the dialog then confirms with the success toast
	 * and closes. Resolve false to stay open (the caller shows why through `error`).
	 */
	onSave: () => Promise<boolean>;
	onClose: () => void;
	/** Why the last save failed, shown above the buttons (text, or a list of problems). */
	error?: ReactNode;
	saveLabel?: string;
	/** Keeps Guardar disabled, e.g. when the data changed elsewhere and must be reloaded first. */
	saveDisabled?: boolean;
	maxWidth?: string;
	/** A way out on the left of the footer, e.g. a link to the full record. */
	footerStart?: ReactNode;
	children: ReactNode;
}

/**
 * Edits one section of a record, the same in every portal: a bottom sheet on phones, a dialog from
 * sm, Cancelar then Guardar. Closing with unsaved changes (Cancelar, Esc, a tap outside) asks first.
 * On a read-only page it only shows the record: its fields are disabled and Fechar replaces both buttons.
 */
export function EditDialog({
	open,
	title,
	description,
	dirty,
	onSave,
	onClose,
	error,
	saveLabel,
	saveDisabled = false,
	maxWidth,
	footerStart,
	children,
}: Readonly<EditDialogProps>) {
	const readOnly = useReadOnly();
	const [saving, setSaving] = useState(false);
	const [confirmingDiscard, setConfirmingDiscard] = useState(false);

	const requestClose = () => {
		if (saving) return;
		if (dirty && !readOnly) setConfirmingDiscard(true);
		else onClose();
	};

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (readOnly) return;
		setSaving(true);
		try {
			if (await onSave()) {
				showSuccess();
				onClose();
			}
		} finally {
			setSaving(false);
		}
	};

	return (
		<>
			<Dialog
				open={open}
				onClose={requestClose}
				title={title}
				description={description}
				maxWidth={maxWidth}
			>
				<form onSubmit={submit} noValidate>
					<fieldset disabled={readOnly} className="min-w-0">
						{children}
					</fieldset>
					{error && (
						<Alert tone="danger" className="mt-4">
							{error}
						</Alert>
					)}
					<DialogFooter>
						{footerStart && <div className="sm:mr-auto *:w-full sm:*:w-auto">{footerStart}</div>}
						<Button variant="outline" onClick={requestClose} disabled={saving}>
							{readOnly ? t("common.close") : t("common.cancel")}
						</Button>
						{!readOnly && (
							<Button
								type="submit"
								loading={saving}
								loadingText={t("common.saving")}
								disabled={saveDisabled}
							>
								{saveLabel ?? t("common.save")}
							</Button>
						)}
					</DialogFooter>
				</form>
			</Dialog>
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
