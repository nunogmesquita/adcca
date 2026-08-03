import type { ReactNode, SyntheticEvent } from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { FormError } from "./FormError";

interface AdminEntityFormProps {
	/** Page title (e.g. "Criar Atleta") */
	title: string;
	/** Optional subtitle below title */
	subtitle?: string;
	/** Back button label */
	backLabel: string;
	/** Back button handler */
	onBack: () => void;
	/** Form submit handler */
	onSubmit: (e: SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	/** Submit button label */
	submitLabel?: string;
	/** Cancel button label (defaults to "Cancelar") */
	cancelLabel?: string;
	/** Cancel handler (defaults to onBack) */
	onCancel?: () => void;
	/** Loading state for submit button */
	loading?: boolean;
	/** Loading text for submit button */
	loadingText?: string;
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
	cancelLabel,
	onCancel,
	loading = false,
	loadingText,
	error,
	maxWidth = "max-w-4xl",
	children,
}: Readonly<AdminEntityFormProps>) {
	return (
		<div className={maxWidth}>
			{/* Back button */}
			<div className="flex items-center justify-between mb-6">
				<Button variant="ghost" onClick={onBack}>
					← {backLabel}
				</Button>
			</div>

			{/* Title */}
			<div className="mb-6">
				<h1 className="font-heading text-2xl font-semibold text-gray-800">{title}</h1>
				{subtitle && <p className="mt-1 text-sm text-text-light">{subtitle}</p>}
			</div>

			{/* Error */}
			<FormError message={error} />

			{/* Form */}
			<form onSubmit={onSubmit} className="space-y-8">
				{children}

				{/* Submit / Cancel row */}
				<div className="flex gap-3">
					<Button
						type="submit"
						loading={loading}
						loadingText={loadingText ?? t("common.saving")}
					>
						{submitLabel ?? t("common.save")}
					</Button>
					<Button variant="outline" onClick={onCancel ?? onBack} disabled={loading}>
						{cancelLabel ?? t("common.cancel")}
					</Button>
				</div>
			</form>
		</div>
	);
}
