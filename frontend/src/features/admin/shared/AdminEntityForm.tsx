import type { FormEvent, ReactNode } from "react";
import { Alert, BackLink, Button, PageHeader } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { FormError } from "./FormError";

/** The record was saved, but some of the files chosen for it did not go up. */
export interface SavedWithout {
	/** The names of the files that are missing. */
	files: readonly string[];
	/** Goes to the record, where they can be sent again. */
	open: () => void;
}

interface AdminEntityFormProps {
	/** Page title (e.g. "Criar Atleta") */
	title: string;
	/** Optional subtitle below title */
	subtitle?: string;
	/** Back button label */
	backLabel: string;
	/** Runs for the back button and for "Cancelar" */
	onBack: () => void;
	/** What stops the form from being sent, e.g. an invalid field; null when nothing does. */
	check?: () => string | null;
	/** Sends the form, and leaves the page when that is due. If it fails, the form says why. */
	onSubmit: () => unknown;
	/** Submit button label */
	submitLabel?: string;
	/** What a failure says when the server gives no reason. */
	submitError?: string;
	/** Once set, the fields lock and the button opens the record, instead of saving a second one. */
	savedWithout?: SavedWithout | null;
	/** Max width class (default: "max-w-4xl") */
	maxWidth?: string;
	/** Form contents */
	children: ReactNode;
}

/**
 * A page that creates or edits a record: back link, title, fields, then Guardar and Cancelar. What
 * is wrong shows above the fields, and is scrolled to.
 */
export function AdminEntityForm({
	title,
	subtitle,
	backLabel,
	onBack,
	check,
	onSubmit,
	submitLabel = t("common.save"),
	submitError,
	savedWithout,
	maxWidth = "max-w-4xl",
	children,
}: Readonly<AdminEntityFormProps>) {
	const sending = useAction(submitError);

	async function submit(event: FormEvent) {
		event.preventDefault();
		if (savedWithout) return savedWithout.open();
		const problem = check?.() ?? null;
		sending.setError(problem);
		if (!problem) await sending.run(onSubmit);
	}

	return (
		<div className={maxWidth}>
			{/* Back button */}
			<div className="flex items-center justify-between mb-6">
				<BackLink onClick={onBack}>{backLabel}</BackLink>
			</div>

			{/* Title */}
			<PageHeader title={title} subtitle={subtitle} className="mb-6" />

			{/* Error */}
			<FormError message={sending.error} />
			{savedWithout && (
				<Alert tone="warning" className="mb-6">
					{t("admin.shared.savedWithout.message", { files: savedWithout.files.join(", ") })}
				</Alert>
			)}

			{/* Form */}
			<form onSubmit={submit} className="space-y-8">
				<fieldset
					disabled={savedWithout != null}
					className="min-w-0 space-y-8 *:last:mb-0 disabled:opacity-60"
				>
					{children}
				</fieldset>

				{/* Submit / Cancel row */}
				<div className="flex gap-3">
					<Button type="submit" loading={sending.busy} loadingText={t("common.saving")}>
						{savedWithout ? t("admin.shared.savedWithout.open") : submitLabel}
					</Button>
					<Button variant="outline" onClick={onBack} disabled={sending.busy}>
						{t("common.cancel")}
					</Button>
				</div>
			</form>
		</div>
	);
}
