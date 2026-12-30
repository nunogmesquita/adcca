import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { FormDialog } from "./FormDialog";

interface TypedConfirmDialogProps {
	title: string;
	/** What happens, irreversibly. */
	children: ReactNode;
	/** The text the admin must type to confirm, usually the record's name. */
	confirmText: string;
	confirmLabel: string;
	/** Does it. The dialog waits, and says why if it fails. */
	onConfirm: () => unknown;
	onCancel: () => void;
}

/** A confirmation for irreversible actions: the button only unlocks once [confirmText] is typed. */
export function TypedConfirmDialog({
	title,
	children,
	confirmText,
	confirmLabel,
	onConfirm,
	onCancel,
}: Readonly<TypedConfirmDialogProps>) {
	const [typed, setTyped] = useState("");
	return (
		<FormDialog
			title={title}
			maxWidth="max-w-md"
			destructive
			submitLabel={confirmLabel}
			submittingLabel={t("confirmDialog.processing")}
			submitDisabled={typed.trim() !== confirmText.trim()}
			onSubmit={onConfirm}
			onClose={onCancel}
		>
			<div className="space-y-3 text-sm text-text-light">
				{children}
				<label className="block">
					<span className="mb-1 block">
						{t("confirmDialog.typeToConfirm", { text: confirmText })}
					</span>
					<input
						value={typed}
						onChange={(e) => setTyped(e.target.value)}
						className="form-input"
						autoComplete="off"
					/>
				</label>
			</div>
		</FormDialog>
	);
}
