import { Badge, Button } from "@/components/ui";
import { formatDate } from "@/utils/schoolYear";

interface EditionInfoBarProps {
	name: string;
	startDate: string;
	endDate: string;
	/** e.g. "12 de 30 vagas ocupadas", or nothing without a capacity. */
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
			className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 ${className}`}
		>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
				<span className="font-medium text-on-surface">{name}</span>
				<span className="text-text-light">
					{formatDate(startDate)} — {formatDate(endDate)}
				</span>
				{capacityLabel && <span className="text-text-light">{capacityLabel}</span>}
				<Badge variant={isOpen ? "green" : "red"} className="rounded-full px-2">
					{isOpen ? openLabel : closedLabel}
				</Badge>
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<Button variant={isOpen ? "danger" : "outline"} size="sm" onClick={onToggleOpen}>
					{toggleLabel}
				</Button>
				<Button variant="outline" size="sm" onClick={onEdit}>
					{editLabel}
				</Button>
			</div>
		</div>
	);
}
