import { Badge, Button } from "@/components/ui";

interface EditionInfoBarProps {
	name: string;
	startDate: string;
	endDate: string;
	/** e.g. "12/30 vagas" or null if no capacity */
	capacityLabel?: string;
	isOpen: boolean;
	openLabel: string;
	closedLabel: string;
	toggleLabel: string;
	editLabel: string;
	onToggleOpen: () => void;
	onEdit: () => void;
	className?: string;
}

/**
 * Shared edition info bar used by Colónias and Férias Desportivas admin pages.
 * Shows edition name, dates, capacity, open/close status, and action buttons.
 */
export function EditionInfoBar({
	name,
	startDate,
	endDate,
	capacityLabel,
	isOpen,
	openLabel,
	closedLabel,
	toggleLabel,
	editLabel,
	onToggleOpen,
	onEdit,
	className = "",
}: Readonly<EditionInfoBarProps>) {
	return (
		<div
			className={`flex items-center justify-between rounded-lg border border-border bg-white px-4 py-3 ${className}`}
		>
			<div className="flex items-center gap-4 text-sm">
				<span className="font-medium text-gray-800">{name}</span>
				<span className="text-text-light">
					{startDate} — {endDate}
				</span>
				{capacityLabel && <span className="text-text-light">{capacityLabel}</span>}
				<Badge variant={isOpen ? "green" : "red"} className="rounded-full px-2">
					{isOpen ? openLabel : closedLabel}
				</Badge>
			</div>
			<div className="flex items-center gap-2">
				<Button
					variant={isOpen ? "danger" : "outline"}
					size="sm"
					onClick={onToggleOpen}
				>
					{toggleLabel}
				</Button>
				<Button variant="outline" size="sm" onClick={onEdit}>
					{editLabel}
				</Button>
			</div>
		</div>
	);
}
