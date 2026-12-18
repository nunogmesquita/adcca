import { useEffect, useState } from "react";
import type { TemplateSummary } from "@/api/coachPlans";
import { ConfirmDialog, LoadingState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { t } from "@/i18n";

interface TemplatePickerProps {
	readonly load: () => Promise<TemplateSummary[]>;
	/** Whether the signed-in coach created this template, which is who may delete it. */
	readonly canDelete: (template: TemplateSummary) => boolean;
	readonly onUse: (template: TemplateSummary) => Promise<void>;
	readonly onDelete: (template: TemplateSummary) => Promise<void>;
	readonly onClose: () => void;
}

/** The club's training templates: start a plan from one, or delete one you made. */
export function TemplatePicker({ load, canDelete, onUse, onDelete, onClose }: TemplatePickerProps) {
	const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState<TemplateSummary | null>(null);

	useEffect(() => {
		let current = true;
		load()
			.then((found) => current && setTemplates(found))
			.catch((err) => {
				if (!current) return;
				setTemplates([]);
				setError(err instanceof Error ? err.message : t("coach.plan.templates.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [load]);

	const run = async (action: () => Promise<void>, fallback: string) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : fallback);
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} maxWidth="max-w-xl" title={t("coach.plan.templates.title")}>
			<p className="mb-3 text-sm text-text-light">{t("coach.plan.templates.replaceWarn")}</p>
			{error && <Alert>{error}</Alert>}
			{templates === null && <LoadingState />}
			{templates?.length === 0 && !error && (
				<EmptyState message={t("coach.plan.templates.empty")} />
			)}
			<ul className="max-h-[60vh] divide-y divide-border overflow-y-auto rounded-lg border border-border empty:hidden">
				{templates?.map((template) => (
					<li key={template.id} className="flex items-center justify-between gap-3 px-3 py-2">
						<span className="min-w-0 text-sm">
							<span className="block truncate font-medium text-on-surface">{template.name}</span>
							<span className="block text-xs text-text-light">
								{t("coach.plan.templates.meta", {
									count: String(template.exerciseCount),
									minutes: String(template.totalMinutes),
								})}
								{template.authorName && ` · ${template.authorName}`}
							</span>
						</span>
						<span className="flex shrink-0 gap-1">
							{canDelete(template) && (
								<Button
									size="sm"
									variant="danger"
									disabled={busy}
									aria-label={`${t("coach.plan.templates.delete")}: ${template.name}`}
									onClick={() => setDeleting(template)}
								>
									{t("coach.plan.templates.delete")}
								</Button>
							)}
							<Button
								size="sm"
								disabled={busy}
								aria-label={`${t("coach.plan.templates.use")}: ${template.name}`}
								onClick={() => run(() => onUse(template), t("coach.plan.templates.errorUse"))}
							>
								{t("coach.plan.templates.use")}
							</Button>
						</span>
					</li>
				))}
			</ul>
			<ConfirmDialog
				open={deleting !== null}
				title={t("coach.plan.templates.deleteTitle")}
				message={t("coach.plan.templates.deleteMessage", { name: deleting?.name ?? "" })}
				confirmLabel={t("coach.plan.templates.delete")}
				onCancel={() => setDeleting(null)}
				onConfirm={() => {
					const template = deleting;
					setDeleting(null);
					if (!template) return;
					run(async () => {
						await onDelete(template);
						setTemplates((list) => list?.filter((l) => l.id !== template.id) ?? list);
						setBusy(false);
					}, t("coach.plan.templates.error"));
				}}
			/>
		</Dialog>
	);
}
