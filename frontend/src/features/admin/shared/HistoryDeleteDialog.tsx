import type { DeletionImpact } from "@/api/activities";
import { LoadError, LoadingState } from "@/components/ui";
import { FormDialog } from "@/components/ui/FormDialog";
import { TypedConfirmDialog } from "@/components/ui/TypedConfirmDialog";
import { useAsync } from "@/hooks/useAsync";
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
	const load = useAsync(loadImpact, []);
	const impact = load.data;

	if (impact?.hasHistory) {
		return (
			<TypedConfirmDialog
				title={title}
				confirmText={impact.confirmationName}
				confirmLabel={t("admin.shared.historyDelete.confirm")}
				onConfirm={() => onDelete(impact.confirmationName)}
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
		<FormDialog
			title={title}
			maxWidth="max-w-md"
			destructive
			submitLabel={t("common.delete")}
			submittingLabel={t("confirmDialog.processing")}
			submitDisabled={impact === null}
			onSubmit={() => onDelete(null)}
			onClose={onCancel}
		>
			{load.status === "loading" && <LoadingState />}
			{load.status === "error" && <LoadError onRetry={load.reload} />}
			{load.status === "ready" && (
				<p className="text-sm text-text-light">
					{t("admin.shared.historyDelete.plain", { name: label })}
				</p>
			)}
		</FormDialog>
	);
}
