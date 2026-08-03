import { useState } from "react";

export interface SelectionEntry {
	id: string;
	sport: string;
	level: string;
}

export function useSelections(
	initial: SelectionEntry[] = [{ id: crypto.randomUUID(), sport: "", level: "" }],
) {
	const [selections, setSelections] = useState<SelectionEntry[]>(initial);

	function addSelection() {
		setSelections([...selections, { id: crypto.randomUUID(), sport: "", level: "" }]);
	}

	function removeSelection(index: number) {
		if (selections.length > 1) {
			setSelections(selections.filter((_, i) => i !== index));
		}
	}

	function updateSelection(index: number, field: keyof SelectionEntry, value: string) {
		setSelections((prev) => {
			const updated = [...prev];
			const current = updated[index];
			if (current) {
				updated[index] = { ...current, [field]: value };
			}
			return updated;
		});
	}

	return { selections, setSelections, addSelection, removeSelection, updateSelection };
}
