import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui";

interface CollapsibleSectionProps {
	title: string;
	defaultOpen?: boolean;
	children: ReactNode;
}

export function CollapsibleSection({
	title,
	defaultOpen = false,
	children,
}: Readonly<CollapsibleSectionProps>) {
	const [open, setOpen] = useState(defaultOpen);

	return (
		<section className="rounded-xl border border-border bg-surface shadow-sm">
			<div className="flex items-center justify-between p-6">
				<h2 className="text-sm font-semibold text-on-surface-variant">{title}</h2>
				<Button
					variant="ghost"
					size="sm"
					onClick={() => setOpen((prev) => !prev)}
					aria-expanded={open}
					aria-label={title}
				>
					<svg
						className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						strokeWidth={2}
						aria-hidden="true"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
					</svg>
				</Button>
			</div>
			{open && <div className="px-6 pb-6">{children}</div>}
		</section>
	);
}
