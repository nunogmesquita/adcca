import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { Button } from "./Button";
import { Dialog, DialogFooter } from "./Dialog";

interface TypedConfirmDialogProps {
	title: string;
	/** What happens, irreversibly. */
	children: ReactNode;
	/** The text the admin must type to confirm, usually the record's name. */
	confirmText: string;
	confirmLabel: string;
	loading?: boolean;
	error?: string | null;
	onConfirm: () => void;
	onCancel: () => void;
}

/** A confirmation for irreversible actions: the button only unlocks once [confirmText] is typed. */
export function TypedConfirmDialog({
	title,
	children,
	confirmText,
	confirmLabel,
	loading = false,
	error,
	onConfirm,
	onCancel,
}: Readonly<TypedConfirmDialogProps>) {
	const [typed, setTyped] = useState("");
	const matches = typed.trim() === confirmText.trim();
	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<div className="space-y-3 text-sm text-text-light">
				{children}
				<label className="block">
					<span className="mb-1 block">
						{t("confirmDialog.typeToConfirm", { text: confirmText })}
					</span>
					<input
						value={typed}
						onChange={(e) => setTyped(e.target.value)}
						className="w-full rounded border border-border bg-surface px-3 py-2 text-sm text-on-surface"
						autoComplete="off"
					/>
				</label>
				{error && (
					<p role="alert" className="text-status-danger-text">
						{error}
					</p>
				)}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel} disabled={loading}>
					{t("common.cancel")}
				</Button>
				<Button
					variant="destructive"
					onClick={onConfirm}
					disabled={!matches}
					loading={loading}
					loadingText={t("confirmDialog.processing")}
				>
					{confirmLabel}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
