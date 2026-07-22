import type { ReactNode } from "react";

interface SectionProps {
	title: string;
	children: ReactNode;
}

export function FormSection({ title, children }: Readonly<SectionProps>) {
	return (
		<div className="mb-8">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}
