import { useState } from "react";

export type CheckboxSet = ReturnType<typeof useCheckboxSet>;

/** Which items of a list are ticked, all of them to begin with. */
export function useCheckboxSet(initialIds: string[]) {
	const [selected, setSelected] = useState<Set<string>>(new Set(initialIds));

	const toggle = (id: string) =>
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});

	const toggleAll = (allIds: string[]) =>
		setSelected(selected.size === allIds.length ? new Set() : new Set(allIds));

	const toggleGroup = (ids: string[]) =>
		setSelected((prev) => {
			const next = new Set(prev);
			const allChecked = ids.every((id) => next.has(id));
			for (const id of ids) allChecked ? next.delete(id) : next.add(id);
			return next;
		});

	return { selected, toggle, toggleAll, toggleGroup };
}
