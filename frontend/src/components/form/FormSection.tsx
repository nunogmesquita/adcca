import type { ReactNode } from "react";

interface SectionProps {
	title: string;
	/** Shown beside the title, e.g. an InfoTip explaining the section. */
	info?: ReactNode;
	children: ReactNode;
}

export function FormSection({ title, info, children }: Readonly<SectionProps>) {
	return (
		<div className="mb-8">
			<h2 className="text-label mb-4 flex items-center gap-2 border-b border-outline pb-3 text-on-surface">
				{title}
				{info}
			</h2>
			{children}
		</div>
	);
}
