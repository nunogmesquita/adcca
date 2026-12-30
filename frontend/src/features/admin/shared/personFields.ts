import type { IdDocumentValue } from "@/utils/idDocuments";

/** What the fields of an athlete and of a guardian have in common. */
export interface PersonFieldsProps<T> {
	readonly value: T;
	/** Edits the fields; read-only when absent. */
	readonly onChange?: (value: T) => void;
	/** The document on file: an unchanged CC is not held to the check digit. */
	readonly documentOnFile?: IdDocumentValue | null;
	/** Two columns at most, for the narrower edit dialog. */
	readonly inDialog?: boolean;
	/** Leaves out what coaches are not shown, instead of listing it as blank: NIF, CC and discounts. */
	readonly forCoach?: boolean;
}

/** What takes a whole row of the grid. */
export function personRow(inDialog = false): string {
	return `sm:col-span-2${inDialog ? "" : " lg:col-span-3"}`;
}

export function personGrid(inDialog = false): string {
	return `grid grid-cols-1 gap-4 sm:grid-cols-2${inDialog ? "" : " lg:grid-cols-3"}`;
}
