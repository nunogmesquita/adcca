import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function PanelTopBar() {
	return (
		<div className="flex items-center justify-end border-b border-border bg-surface px-6 h-10">
			<ThemeToggle />
		</div>
	);
}
