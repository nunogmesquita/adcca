import type { ReactNode } from "react";
import { t } from "@/i18n";
import { Button } from "./Button";
import { Dialog, DialogFooter } from "./Dialog";

interface ConfirmDialogProps {
	open: boolean;
	title: string;
	message: string;
	confirmLabel?: string;
	cancelLabel?: string;
	variant?: "primary" | "danger";
	loading?: boolean;
	loadingText?: string;
	/** Extra content under the message, e.g. a list of the conflicts. */
	children?: ReactNode;
	onConfirm: () => void;
	onCancel: () => void;
}

/**
 * Generic confirmation dialog. Use variant="danger" for destructive actions.
 */
export function ConfirmDialog({
	open,
	title,
	message,
	confirmLabel,
	cancelLabel = t("confirmDialog.cancel"),
	variant = "danger",
	loading = false,
	loadingText,
	children,
	onConfirm,
	onCancel,
}: Readonly<ConfirmDialogProps>) {
	const defaultConfirmLabel =
		variant === "danger" ? t("confirmDialog.delete") : t("confirmDialog.confirm");

	return (
		<Dialog open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
			<p className="text-sm text-text-light">{message}</p>
			{children}
			<DialogFooter>
				<Button variant="outline" onClick={onCancel} disabled={loading}>
					{cancelLabel}
				</Button>
				<Button
					variant={variant === "danger" ? "destructive" : "primary"}
					onClick={onConfirm}
					loading={loading}
					loadingText={loadingText ?? t("confirmDialog.processing")}
				>
					{confirmLabel ?? defaultConfirmLabel}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
