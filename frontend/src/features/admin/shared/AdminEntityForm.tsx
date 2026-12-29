import type { ReactNode, SyntheticEvent } from "react";
import { BackLink, Button, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { FormError } from "./FormError";

interface AdminEntityFormProps {
	/** Page title (e.g. "Criar Atleta") */
	title: string;
	/** Optional subtitle below title */
	subtitle?: string;
	/** Back button label */
	backLabel: string;
	/** Runs for the back button and for "Cancelar" */
	onBack: () => void;
	/** Form submit handler */
	onSubmit: (e: SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	/** Submit button label */
	submitLabel?: string;
	/** Loading state for submit button */
	loading?: boolean;
	/** Error message to display */
	error?: string | null;
	/** Max width class (default: "max-w-4xl") */
	maxWidth?: string;
	/** Form contents */
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin create/edit entity forms.
 * Provides consistent back button, title, error banner, and submit/cancel row.
 */
export function AdminEntityForm({
	title,
	subtitle,
	backLabel,
	onBack,
	onSubmit,
	submitLabel,
	loading = false,
	error,
	maxWidth = "max-w-4xl",
	children,
}: Readonly<AdminEntityFormProps>) {
	return (
		<div className={maxWidth}>
			{/* Back button */}
			<div className="flex items-center justify-between mb-6">
				<BackLink onClick={onBack}>{backLabel}</BackLink>
			</div>

			{/* Title */}
			<PageHeader title={title} subtitle={subtitle} className="mb-6" />

			{/* Error */}
			<FormError message={error} />

			{/* Form */}
			<form onSubmit={onSubmit} className="space-y-8">
				{children}

				{/* Submit / Cancel row */}
				<div className="flex gap-3">
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{submitLabel ?? t("common.save")}
					</Button>
					<Button variant="outline" onClick={onBack} disabled={loading}>
						{t("common.cancel")}
					</Button>
				</div>
			</form>
		</div>
	);
}
