import { Badge, Button, Icon } from "@/components/ui";
import { formatDate } from "@/utils/dateUtils";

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
	/** What clicking the bar does ("Editar edição"): its accessible name. */
	editLabel: string;
	onToggleOpen: () => void;
	onEdit: () => void;
	/** Shown beside the open/close button when given. */
	deleteLabel?: string;
	onDelete?: () => void;
	className?: string;
}

/**
 * Shared edition info bar used by Colónias and Férias Desportivas admin pages: name, dates,
 * capacity and status. The whole bar opens the edition's form; open/close (and delete, when the
 * page offers it) sit on its right.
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
	deleteLabel,
	onDelete,
	className = "",
}: Readonly<EditionInfoBarProps>) {
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: the bar's own button below is the keyboard path; this only widens the click area
		// biome-ignore lint/a11y/useKeyWithClickEvents: same as above
		<div
			onClick={onEdit}
			className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 transition hover:border-primary/60 ${className}`}
		>
			<button
				type="button"
				onClick={(e) => {
					e.stopPropagation();
					onEdit();
				}}
				aria-label={`${editLabel}: ${name}`}
				title={editLabel}
				className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 text-start text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
			>
				<span className="font-medium text-on-surface">{name}</span>
				<span className="text-text-light">
					{formatDate(startDate)} — {formatDate(endDate)}
				</span>
				{capacityLabel && <span className="text-text-light">{capacityLabel}</span>}
				<Badge variant={isOpen ? "green" : "red"} className="rounded-full px-2">
					{isOpen ? openLabel : closedLabel}
				</Badge>
				<Icon name="edit" size={16} className="text-text-light" />
			</button>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: stops the bar's click from opening the form */}
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: the buttons inside handle the keyboard */}
			<div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
				<Button variant={isOpen ? "danger" : "outline"} size="sm" onClick={onToggleOpen}>
					{toggleLabel}
				</Button>
				{onDelete && deleteLabel && (
					<Button variant="danger" size="sm" onClick={onDelete}>
						{deleteLabel}
					</Button>
				)}
			</div>
		</div>
	);
}
