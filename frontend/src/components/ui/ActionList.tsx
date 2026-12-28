import { Icon } from "./Icon";

export interface MenuAction {
	key: string;
	label: string;
	/** Material Symbols icon name. */
	icon?: string;
	onSelect: () => void;
	variant?: "default" | "danger";
	disabled?: boolean;
}

interface ActionListProps {
	readonly actions: readonly MenuAction[];
	readonly id?: string;
	/** Taller rows, for a sheet or dialog rather than a small popover. */
	readonly large?: boolean;
	readonly className?: string;
}

/** The rows of a menu: one action each, with its icon. */
export function ActionList({ actions, id, large = false, className = "" }: ActionListProps) {
	return (
		<ul id={id} className={className}>
			{actions.map((action) => (
				<li key={action.key}>
					<button
						type="button"
						disabled={action.disabled}
						onClick={action.onSelect}
						className={`flex w-full cursor-pointer items-center gap-3 px-3 text-left font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
							large ? "min-h-12 text-base" : "min-h-11 text-sm"
						} ${
							action.variant === "danger"
								? "text-status-danger-text hover:bg-status-danger-bg"
								: "text-on-surface hover:bg-bg-light"
						}`}
					>
						{action.icon && <Icon name={action.icon} />}
						{action.label}
					</button>
				</li>
			))}
		</ul>
	);
}
