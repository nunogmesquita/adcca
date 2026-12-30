import type { ReactNode } from "react";
import { EditDialog, type EditDialogProps } from "./EditDialog";
import type { SectionEdit } from "./useSectionEdit";

interface SectionEditDialogProps<T>
	extends Omit<
		EditDialogProps,
		"open" | "dirty" | "check" | "beforeSave" | "onSave" | "onClose" | "children"
	> {
	/** What useSectionEdit gave for the section. */
	edit: SectionEdit<T>;
	/** What stops the draft from being saved, e.g. an invalid field; null when nothing does. */
	check?: (draft: T) => ReactNode;
	/** Asks something about the change first; resolve false to go back to the form. */
	beforeSave?: (draft: T) => Promise<boolean>;
	onSave: (draft: T) => Promise<unknown>;
	children: (draft: T, setDraft: (next: T) => void) => ReactNode;
}

/** The dialog a section's Editar opens: the fields edit a draft, and Guardar saves it. */
export function SectionEditDialog<T>({
	edit,
	check,
	beforeSave,
	onSave,
	children,
	...dialog
}: Readonly<SectionEditDialogProps<T>>) {
	const { draft } = edit;
	if (draft === null) return null;
	return (
		<EditDialog
			{...dialog}
			dirty={edit.dirty}
			check={() => check?.(draft)}
			beforeSave={beforeSave && (() => beforeSave(draft))}
			onSave={() => onSave(draft)}
			onClose={edit.close}
		>
			{children(draft, edit.setDraft)}
		</EditDialog>
	);
}
