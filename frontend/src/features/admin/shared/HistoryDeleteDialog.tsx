import { useEffect, useRef, useState } from "react";
import type { DeletionImpact } from "@/api/activities";
import { Button, Dialog, DialogFooter, LoadingState } from "@/components/ui";
import { TypedConfirmDialog } from "@/components/ui/TypedConfirmDialog";
import { t } from "@/i18n";

interface HistoryDeleteDialogProps {
	title: string;
	/** What is being deleted, as the admin knows it. */
	label: string;
	loadImpact: () => Promise<DeletionImpact>;
	/** Deletes; [confirm] is the typed name when the record has history, else null. */
	onDelete: (confirm: string | null) => Promise<void>;
	onCancel: () => void;
}

const IMPACT_ROWS = [
	["enrollments", "admin.shared.historyDelete.enrollments"],
	["teams", "admin.shared.historyDelete.teams"],
	["events", "admin.shared.historyDelete.events"],
	["attendance", "admin.shared.historyDelete.attendance"],
	["invoiceLines", "admin.shared.historyDelete.invoiceLines"],
] as const;

/**
 * Deleting something that may carry history (an activity, a sport): first shows what else would go
 * and, when there is any, asks for the name to be typed back. A record with nothing attached gets
 * a plain confirmation.
 */
export function HistoryDeleteDialog({
	title,
	label,
	loadImpact,
	onDelete,
	onCancel,
}: Readonly<HistoryDeleteDialogProps>) {
	const [impact, setImpact] = useState<DeletionImpact | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	// Loaded once per dialog: callers may pass a new function on every render.
	const load = useRef(loadImpact);
	useEffect(() => {
		load
			.current()
			.then(setImpact)
			.catch((err: unknown) =>
				setError(err instanceof Error ? err.message : t("common.loadError")),
			);
	}, []);

	async function remove(confirm: string | null) {
		setBusy(true);
		setError(null);
		try {
			await onDelete(confirm);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
			setBusy(false);
		}
	}

	if (impact?.hasHistory) {
		return (
			<TypedConfirmDialog
				title={title}
				confirmText={impact.confirmationName}
				confirmLabel={t("admin.shared.historyDelete.confirm")}
				loading={busy}
				error={error}
				onConfirm={() => remove(impact.confirmationName)}
				onCancel={onCancel}
			>
				<p>{t("admin.shared.historyDelete.intro", { name: label })}</p>
				<ul className="list-disc space-y-0.5 pl-5 text-on-surface">
					{IMPACT_ROWS.filter(([key]) => impact[key] > 0).map(([key, labelKey]) => (
						<li key={key}>{t(labelKey, { count: String(impact[key]) })}</li>
					))}
				</ul>
				<p>{t("admin.shared.historyDelete.invoicesStay")}</p>
			</TypedConfirmDialog>
		);
	}

	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			{impact === null && !error ? (
				<LoadingState />
			) : (
				<p className="text-sm text-text-light">
					{t("admin.shared.historyDelete.plain", { name: label })}
				</p>
			)}
			{error && (
				<p role="alert" className="mt-3 text-sm text-status-danger-text">
					{error}
				</p>
			)}
			<DialogFooter>
				<Button variant="outline" onClick={onCancel} disabled={busy}>
					{t("common.cancel")}
				</Button>
				<Button
					variant="destructive"
					onClick={() => remove(null)}
					disabled={impact === null}
					loading={busy}
				>
					{t("common.delete")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
