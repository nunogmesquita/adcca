import { t } from "@/i18n";
import { Alert } from "./Alert";

interface LoadErrorProps {
	/** What failed, in the reader's words; defaults to a generic "could not load". */
	message?: string;
	/** Shows a "Tentar de novo" button when given. */
	onRetry?: () => void;
	className?: string;
}

/** A failed load, the same in every portal: a danger Alert with a retry button. */
export function LoadError({ message, onRetry, className }: Readonly<LoadErrorProps>) {
	return (
		<Alert
			tone="danger"
			className={className}
			action={
				onRetry && (
					<button
						type="button"
						onClick={onRetry}
						className="min-h-11 cursor-pointer px-2 font-semibold underline-offset-2 hover:underline pointer-fine:min-h-0"
					>
						{t("common.retry")}
					</button>
				)
			}
		>
			{message ?? t("common.panel.loadError")}
		</Alert>
	);
}
