import type { ReactNode } from "react";

interface DetailFieldProps {
	label: string;
	value: ReactNode;
}

/**
 * Shared read-only field for detail pages.
 * Small label + value below.
 */
export function DetailField({ label, value }: Readonly<DetailFieldProps>) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="text-sm text-on-surface">{value}</p>
		</div>
	);
}
