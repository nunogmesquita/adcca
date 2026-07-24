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
	cancelLabel = "Cancelar",
	variant = "danger",
	loading = false,
	loadingText,
	onConfirm,
	onCancel,
}: Readonly<ConfirmDialogProps>) {
	const defaultConfirmLabel = variant === "danger" ? "Eliminar" : "Confirmar";

	return (
		<Dialog open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
			<p className="text-sm text-text-light">{message}</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel} disabled={loading}>
					{cancelLabel}
				</Button>
				<Button
					variant={variant === "danger" ? "destructive" : "primary"}
					onClick={onConfirm}
					loading={loading}
					loadingText={loadingText ?? "A processar..."}
				>
					{confirmLabel ?? defaultConfirmLabel}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
