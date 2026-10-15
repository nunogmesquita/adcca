import type { ReactNode } from "react";

interface FieldGroupProps {
	/** Group name, read by screen readers before each field in it. */
	readonly legend: string;
	readonly children: ReactNode;
	/** Layout of the fields, e.g. "sm:grid-cols-2". */
	readonly className?: string;
}

/** A titled group of related fields (identity, documents, address...) inside a form step. */
export function FieldGroup({ legend, children, className = "" }: FieldGroupProps) {
	return (
		<fieldset className="min-w-0 border-t border-outline pt-5">
			<legend className="text-headline-sm float-left mb-4 w-full text-on-surface">{legend}</legend>
			<div className={`clear-left grid grid-cols-1 gap-5 ${className}`}>{children}</div>
		</fieldset>
	);
}
