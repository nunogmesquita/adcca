import type { FunctionColumn, FunctionDoc, FunctionDocSave } from "@/api/coachTeams";

/** The vacant-column ids the server accepts start with this. */
const VACANT_PREFIX = "v-";

const newId = (prefix: string) => `${prefix}${crypto.randomUUID().slice(0, 8)}`;

export function addMoment(doc: FunctionDoc, name: string): FunctionDoc {
	return { ...doc, moments: [...doc.moments, { id: newId("m-"), name }] };
}

export function renameMoment(doc: FunctionDoc, momentId: string, name: string): FunctionDoc {
	return { ...doc, moments: doc.moments.map((m) => (m.id === momentId ? { ...m, name } : m)) };
}

export function removeMoment(doc: FunctionDoc, momentId: string): FunctionDoc {
	const { [momentId]: _removed, ...cells } = doc.cells;
	return { ...doc, moments: doc.moments.filter((m) => m.id !== momentId), cells };
}

export function moveMoment(doc: FunctionDoc, momentId: string, direction: -1 | 1): FunctionDoc {
	const from = doc.moments.findIndex((m) => m.id === momentId);
	const to = from + direction;
	if (from < 0 || to < 0 || to >= doc.moments.length) return doc;
	const moments = doc.moments.map((m, i) => {
		if (i === from) return doc.moments[to] ?? m;
		if (i === to) return doc.moments[from] ?? m;
		return m;
	});
	return { ...doc, moments };
}

export function setTasks(
	doc: FunctionDoc,
	momentId: string,
	columnId: string,
	tasks: string[],
): FunctionDoc {
	return {
		...doc,
		cells: { ...doc.cells, [momentId]: { ...doc.cells[momentId], [columnId]: tasks } },
	};
}

export function addVacantColumn(doc: FunctionDoc, name: string): FunctionDoc {
	const column: FunctionColumn = {
		id: newId(VACANT_PREFIX),
		coachId: null,
		name,
		functions: [],
		vacant: true,
	};
	return { ...doc, columns: [...doc.columns, column] };
}

export function renameVacantColumn(doc: FunctionDoc, columnId: string, name: string): FunctionDoc {
	return {
		...doc,
		columns: doc.columns.map((c) => (c.id === columnId && c.vacant ? { ...c, name } : c)),
	};
}

export function removeVacantColumn(doc: FunctionDoc, columnId: string): FunctionDoc {
	const cells = Object.fromEntries(
		Object.entries(doc.cells).map(([momentId, byColumn]) => {
			const { [columnId]: _removed, ...rest } = byColumn;
			return [momentId, rest];
		}),
	);
	return { ...doc, columns: doc.columns.filter((c) => c.id !== columnId || !c.vacant), cells };
}

export function setNotes(doc: FunctionDoc, notes: string): FunctionDoc {
	return { ...doc, notes };
}

/** What to send to the server: people by id, vacant columns by their name. */
export function toSaveRequest(doc: FunctionDoc): FunctionDocSave {
	return {
		version: doc.version,
		moments: doc.moments.map((m) => ({ id: m.id, name: m.name.trim() })),
		columns: doc.columns.map((c) => ({
			id: c.id,
			coachId: c.coachId,
			label: c.vacant ? c.name.trim() : null,
		})),
		cells: doc.cells,
		notes: doc.notes,
	};
}

/** Whether there is something to save: a moment without a name, or a vacant column without one, is not. */
export function saveProblem(doc: FunctionDoc): "moment" | "column" | null {
	if (doc.moments.length === 0 || doc.moments.some((m) => m.name.trim() === "")) return "moment";
	if (doc.columns.some((c) => c.vacant && c.name.trim() === "")) return "column";
	return null;
}

/** The tasks of a cell without the blank rows being typed. */
export function cellTasks(doc: FunctionDoc, momentId: string, columnId: string): string[] {
	return doc.cells[momentId]?.[columnId] ?? [];
}

export function printableTasks(doc: FunctionDoc, momentId: string, columnId: string): string[] {
	return cellTasks(doc, momentId, columnId)
		.map((task) => task.trim())
		.filter(Boolean);
}
