import { ActionMenu, type MenuAction } from "@/components/ui/ActionMenu";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

interface SelectionBarProps {
	count: number;
	/** Every listed row is selected. */
	allSelected: boolean;
	onToggleAll: () => void;
	onClear: () => void;
	/** Bulk actions, most used first. The first ones show as buttons, the rest in a menu. */
	actions: MenuAction[];
}

/** Danger actions get a visible outline on phones, so they read as a button beside the white one. */
function actionStyle(variant: MenuAction["variant"], isPhone: boolean): string {
	if (variant !== "danger") return "bg-white text-navy hover:bg-white/90";
	return isPhone
		? "border border-red-200/50 bg-red-500/15 text-red-100 hover:bg-red-500/25"
		: "text-red-200 hover:bg-white/10";
}

/**
 * The bar that appears while rows are selected. It is navy so selection mode is never mistaken
 * for the normal toolbar. On phones it docks to the bottom edge, within thumb reach, with select
 * all and two actions as buttons; on wider screens it sits above the table with more room.
 */
export function SelectionBar({
	count,
	allSelected,
	onToggleAll,
	onClear,
	actions,
}: Readonly<SelectionBarProps>) {
	const isPhone = useIsPhone();
	const inlineCount = isPhone ? 2 : 3;
	// On wider screens, with one action too many, show it rather than a menu holding a single item.
	const inline =
		!isPhone && actions.length === inlineCount + 1 ? actions : actions.slice(0, inlineCount);
	const overflow = actions.slice(inline.length);

	const actionButtons = (
		<div className="flex min-w-0 items-stretch gap-2">
			{inline.map((action) => (
				<button
					key={action.key}
					type="button"
					onClick={action.onSelect}
					disabled={action.disabled}
					className={`flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-50 md:min-h-9 ${
						isPhone ? "flex-1 py-2" : ""
					} ${actionStyle(action.variant, isPhone)}`}
				>
					{action.icon && (
						<span className="material-symbols-outlined shrink-0 text-[18px]" aria-hidden="true">
							{action.icon}
						</span>
					)}
					<span className={isPhone ? "line-clamp-2 text-center leading-tight" : "truncate"}>
						{action.label}
					</span>
				</button>
			))}
			<ActionMenu label={t("table.moreActions")} actions={overflow} tone="inverse" />
		</div>
	);

	const summary = (
		<div className="flex min-w-0 items-center gap-1">
			<button
				type="button"
				onClick={onClear}
				aria-label={t("table.clearSelection")}
				className="-ml-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white md:h-9 md:w-9"
			>
				<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
					close
				</span>
			</button>
			<span className="truncate text-sm font-semibold" aria-live="polite">
				{t("table.selectedCount", { count: String(count) })}
			</span>
		</div>
	);

	if (isPhone) {
		return (
			<section
				aria-label={t("table.selectionActions")}
				className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-navy px-4 dark:border-t dark:border-white/15 dark:bg-surface-container-high pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-white shadow-[0_-8px_24px_rgb(0_0_0/0.25)]"
			>
				<div className="flex items-center justify-between gap-2">
					{summary}
					<label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm text-white/90">
						<input
							type="checkbox"
							checked={allSelected}
							onChange={onToggleAll}
							className="h-5 w-5 cursor-pointer accent-secondary"
						/>
						{t("table.selectAll")}
					</label>
				</div>
				<div className="mt-1">{actionButtons}</div>
			</section>
		);
	}

	return (
		<section
			aria-label={t("table.selectionActions")}
			className="sticky top-2 z-20 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-navy px-4 py-2 text-white shadow-md dark:border dark:border-white/15 dark:bg-surface-container-high"
		>
			{summary}
			{actionButtons}
		</section>
	);
}
