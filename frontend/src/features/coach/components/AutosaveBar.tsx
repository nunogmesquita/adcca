import { Button, Icon } from "@/components/ui";
import type { AutosaveStatus } from "@/hooks/useAutosave";
import { t } from "@/i18n";

interface AutosaveBarProps {
	readonly status: AutosaveStatus;
	/** Something is stored already, before any change here. */
	readonly stored: boolean;
	/** Why the last save failed. */
	readonly reason: string | null;
	readonly onRetry: () => void;
	readonly onReload: () => void;
}

/** Whether the page is saved, always in sight at the bottom, and what to do when it is not. */
export function AutosaveBar({ status, stored, reason, onRetry, onReload }: AutosaveBarProps) {
	const saved = status === "saved" || (status === "idle" && stored);
	const trouble = status === "failed" || status === "conflict";
	if (status === "idle" && !stored) return null;
	return (
		<div
			data-bottom-bar
			className="sticky bottom-16 z-10 -mx-4 flex min-h-12 flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-2 backdrop-blur md:bottom-0"
		>
			<p
				role={trouble ? "alert" : "status"}
				className={`flex items-center gap-1.5 text-sm ${trouble ? "text-status-danger-text" : "text-text-light"}`}
			>
				{saved && <Icon name="check" size={18} />}
				{saved && t("coach.plan.autosave.saved")}
				{(status === "waiting" || status === "saving") && t("coach.plan.autosave.saving")}
				{status === "failed" && (reason ?? t("coach.plan.errorSave"))}
				{status === "conflict" && t("coach.plan.autosave.conflict")}
			</p>
			{status === "failed" && (
				<Button variant="outline" onClick={onRetry}>
					{t("coach.plan.autosave.retry")}
				</Button>
			)}
			{status === "conflict" && (
				<Button onClick={onReload}>{t("coach.plan.autosave.reload")}</Button>
			)}
		</div>
	);
}
