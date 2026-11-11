import { t } from "@/i18n";

interface LoadingStateProps {
	/** How many placeholder lines to draw. */
	rows?: number;
	className?: string;
}

/**
 * Placeholder lines while data loads, so the page keeps its shape instead of jumping.
 * Use it in place of a bare "A carregar…" line, in every portal.
 */
export function LoadingState({ rows = 3, className = "" }: Readonly<LoadingStateProps>) {
	return (
		<div role="status" aria-busy="true" className={`space-y-3 ${className}`}>
			<span className="sr-only">{t("common.loading")}</span>
			{Array.from({ length: rows }, (_, i) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: placeholder lines have no identity
					key={i}
					aria-hidden="true"
					className="h-4 rounded bg-surface-container motion-safe:animate-pulse"
					style={{ width: `${90 - (i % 3) * 15}%` }}
				/>
			))}
		</div>
	);
}
