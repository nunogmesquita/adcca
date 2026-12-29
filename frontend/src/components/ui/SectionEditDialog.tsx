import type { ReactNode } from "react";
import { EditDialog, type EditDialogProps } from "./EditDialog";
import type { SectionEdit } from "./useSectionEdit";

interface SectionEditDialogProps<T>
	extends Omit<EditDialogProps, "open" | "dirty" | "onSave" | "onClose" | "children"> {
	/** What useSectionEdit gave for the section. */
	edit: SectionEdit<T>;
	/** Saves the draft. True closes the dialog; false keeps it open, with the reason in `error`. */
	onSave: (draft: T) => Promise<boolean>;
	/** Runs when the dialog closes, saved or not, e.g. to clear the error. */
	onClose: () => void;
	children: (draft: T, setDraft: (next: T) => void) => ReactNode;
}

/** The dialog a section's Editar opens: the fields edit a draft, and Guardar saves it. */
export function SectionEditDialog<T>({
	edit,
	onSave,
	onClose,
	children,
	...dialog
}: Readonly<SectionEditDialogProps<T>>) {
	const { draft } = edit;
	return (
		<EditDialog
			{...dialog}
			open={edit.isOpen}
			dirty={edit.dirty}
			onSave={async () => draft !== null && onSave(draft)}
			onClose={() => {
				edit.close();
				onClose();
			}}
		>
			{draft !== null && children(draft, edit.setDraft)}
		</EditDialog>
	);
}
