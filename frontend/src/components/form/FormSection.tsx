import type { ReactNode } from "react";

interface SectionProps {
	title: string;
	children: ReactNode;
}

export function FormSection({ title, children }: Readonly<SectionProps>) {
	return (
		<div className="mb-8">
			<h2 className="text-label-caps mb-4 border-b border-outline pb-3 text-on-surface">
				{title}
			</h2>
			{children}
		</div>
	);
}
