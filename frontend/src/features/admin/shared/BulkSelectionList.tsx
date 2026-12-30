import type { ReactNode } from "react";
import { t } from "@/i18n";
import type { CheckboxSet } from "./useCheckboxSet";

export interface SelectionItem {
	readonly id: string;
	readonly name: string;
}

/** A section of the list, ticked as a whole and with its own actions. */
export interface SelectionGroup<T extends SelectionItem> {
	readonly key: string;
	readonly label: string;
	readonly items: readonly T[];
	/** The ZIP the section's own download makes. */
	readonly zipName: string;
}

interface BulkSelectionListProps<T extends SelectionItem> {
	readonly items: readonly T[];
	readonly selection: CheckboxSet;
	/** The sections the list is split into; none shows it in one piece. */
	readonly groups?: readonly SelectionGroup<T>[];
	/** What to do with everything ticked, beside "Selecionar todos". */
	readonly actions?: ReactNode;
	/** What to do with one section, beside its name. */
	readonly groupActions?: (group: SelectionGroup<T>) => ReactNode;
	/** A note at the end of an item's row. */
	readonly note?: (item: T) => ReactNode;
}

/** The people a bulk dialog acts on, each with a box to tick: all at once, by section or one by one. */
export function BulkSelectionList<T extends SelectionItem>({
	items,
	selection,
	groups = [],
	actions,
	groupActions,
	note,
}: BulkSelectionListProps<T>) {
	const { selected, toggle, toggleAll, toggleGroup } = selection;

	const rows = (list: readonly T[]) => (
		<div className="space-y-0.5">
			{list.map((item) => (
				<label
					key={item.id}
					className="flex items-center gap-2 rounded px-2 py-1 text-sm text-on-surface hover:bg-bg-light cursor-pointer"
				>
					<input
						type="checkbox"
						checked={selected.has(item.id)}
						onChange={() => toggle(item.id)}
						className="checkbox-primary"
					/>
					<span className="flex-1 truncate">{item.name}</span>
					{note?.(item)}
				</label>
			))}
		</div>
	);

	return (
		<>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
					<input
						type="checkbox"
						checked={selected.size === items.length}
						onChange={() => toggleAll(items.map((item) => item.id))}
						className="checkbox-primary"
					/>
					{t("admin.shared.selectAll", { count: String(items.length) })}
				</label>
				{actions}
			</div>
			<div className="mt-3 max-h-96 overflow-y-auto border-t border-border pt-3">
				{groups.length === 0 ? (
					rows(items)
				) : (
					<div className="space-y-3">
						{groups.map((group) => {
							const ids = group.items.map((item) => item.id);
							const allChecked = ids.every((id) => selected.has(id));
							const someChecked = ids.some((id) => selected.has(id));
							return (
								<div key={group.key}>
									<div className="flex items-center justify-between mb-1">
										<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
											<input
												type="checkbox"
												checked={allChecked}
												ref={(el) => {
													if (el) el.indeterminate = someChecked && !allChecked;
												}}
												onChange={() => toggleGroup(ids)}
												className="checkbox-primary"
											/>
											{group.label}
										</label>
										{groupActions?.(group)}
									</div>
									{rows(group.items)}
								</div>
							);
						})}
					</div>
				)}
			</div>
		</>
	);
}
