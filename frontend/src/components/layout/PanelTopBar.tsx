import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

/** Top bar for the admin/coach panels. `actions` renders leading widgets (e.g. the admin bell). */
export function PanelTopBar({ actions }: Readonly<{ actions?: ReactNode }>) {
	return (
		<div className="flex items-center justify-end gap-3 border-b border-border bg-surface px-6 h-10">
			{actions}
			<ThemeToggle />
		</div>
	);
}
