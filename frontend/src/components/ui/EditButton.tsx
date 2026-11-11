import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { Button } from "./Button";
import { ICONS, Icon } from "./Icon";

interface EditButtonProps {
	onClick: () => void;
	/** Defaults to "Editar". */
	label?: string;
	/** Names what it edits for screen readers, e.g. "Editar dados pessoais". */
	ariaLabel?: string;
}

/**
 * The one way to start editing a section: a ghost button with the pencil and the word, on the right
 * of the section header. It is not drawn on read-only pages (a coach viewing an admin page).
 */
export function EditButton({ onClick, label, ariaLabel }: Readonly<EditButtonProps>) {
	const readOnly = useReadOnly();
	if (readOnly) return null;
	return (
		<Button variant="ghost" size="sm" onClick={onClick} aria-label={ariaLabel}>
			<Icon name={ICONS.edit} size={18} />
			{label ?? t("common.edit")}
		</Button>
	);
}
