import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface EditionsLoadStateProps {
	readonly status: "loading" | "error";
	readonly onRetry: () => void;
}

/**
 * What an edition-based enrolment page shows until its editions are known. Nothing of the form or
 * the closed banner appears before then, and a failed request is never mistaken for "closed".
 */
export function EditionsLoadState({ status, onRetry }: EditionsLoadStateProps) {
	if (status === "loading") {
		return <p className="py-10 text-center text-text-muted">{t("common.loading")}</p>;
	}

	return (
		<div className="flex flex-col items-start gap-4 py-10">
			<p role="alert" className="text-body-md text-on-surface-variant">
				{t("common.panel.loadError")}
			</p>
			<Button variant="outline" onClick={onRetry}>
				{t("common.retry")}
			</Button>
		</div>
	);
}
